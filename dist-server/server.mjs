// server.ts
import express from "express";
import dotenv from "dotenv";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var GEMINI_MODEL = "gemini-helium";
var app = express();
app.use(express.json({ limit: "2mb" }));
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });
}
var repoCache = null;
function cleanSemver(raw) {
  const match = raw.match(/\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/);
  return match ? match[0] : raw.replace(/^[\^~>=<\s]+/, "");
}
app.get("/api/health", (_req, res) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const payload = {
    status: "ok",
    version: "7.1.0",
    services: {
      geminiConfigured: Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY"),
      geminiModel: GEMINI_MODEL,
      githubTokenConfigured: Boolean(process.env.GITHUB_TOKEN?.trim()),
      osvApi: "https://api.osv.dev/v1/querybatch",
      openChainApi: "https://api.openchain.xyz/signature-database/v1/lookup",
      npmRegistryApi: "https://registry.npmjs.org"
    }
  };
  res.json(payload);
});
app.get("/api/repo/intel", async (_req, res) => {
  if (repoCache && Date.now() < repoCache.expiresAt) {
    return res.json({ ...repoCache.data, cached: true });
  }
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "rea-workbench/7.1.0"
  };
  if (process.env.GITHUB_TOKEN?.trim()) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN.trim()}`;
  }
  try {
    const [repoRes, relRes] = await Promise.all([
      fetch("https://api.github.com/repos/morluto/rea", {
        headers,
        signal: AbortSignal.timeout(6e3)
      }),
      fetch("https://api.github.com/repos/morluto/rea/releases/latest", {
        headers,
        signal: AbortSignal.timeout(6e3)
      })
    ]);
    if (!repoRes.ok) {
      throw new Error(`GitHub API responded with HTTP ${repoRes.status}`);
    }
    const repo = await repoRes.json();
    let latestRelease = null;
    if (relRes.ok) {
      const rel = await relRes.json();
      if (rel.tag_name) {
        latestRelease = {
          tag: rel.tag_name,
          name: rel.name || rel.tag_name,
          publishedAt: rel.published_at || "",
          url: rel.html_url || "https://github.com/morluto/rea/releases"
        };
      }
    }
    const data = {
      fullName: repo.full_name || "morluto/rea",
      description: repo.description || "Reverse engineer anything from your terminal or agent with one CLI and MCP server.",
      stars: Number(repo.stargazers_count ?? 0),
      forks: Number(repo.forks_count ?? 0),
      openIssues: Number(repo.open_issues_count ?? 0),
      license: repo.license?.spdx_id || "MIT",
      defaultBranch: repo.default_branch || "main",
      latestRelease,
      htmlUrl: repo.html_url || "https://github.com/morluto/rea",
      fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
      cached: false,
      source: "github-live"
    };
    repoCache = { data, expiresAt: Date.now() + 10 * 60 * 1e3 };
    return res.json(data);
  } catch (err) {
    const fallback = {
      fullName: "morluto/rea",
      description: "Reverse engineer anything from your terminal or agent with one CLI and MCP server.",
      stars: 0,
      forks: 0,
      openIssues: 0,
      license: "MIT",
      defaultBranch: "main",
      latestRelease: {
        tag: "v7.1.0",
        name: "rea-agents 7.1.0",
        publishedAt: "2026-12-23T00:00:00Z",
        url: "https://github.com/morluto/rea/releases"
      },
      htmlUrl: "https://github.com/morluto/rea",
      fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
      cached: false,
      source: "fallback-snapshot",
      note: err instanceof Error ? err.message : "GitHub public API unreachable or rate-limited."
    };
    return res.json(fallback);
  }
});
var evmLookupSchema = z.object({
  selectors: z.array(z.string().regex(/^0x[0-9a-fA-F]{8}$/)).min(1).max(60)
});
app.post("/api/evm/lookup", async (req, res) => {
  const parsed = evmLookupSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Provide an array of valid 4-byte hex selectors (0xXXXXXXXX)." });
  }
  const unique = Array.from(new Set(parsed.data.selectors.map((s) => s.toLowerCase())));
  try {
    const url = `https://api.openchain.xyz/signature-database/v1/lookup?function=${encodeURIComponent(
      unique.join(",")
    )}&filter=true`;
    const response = await fetch(url, {
      headers: { "User-Agent": "rea-workbench/7.1.0" },
      signal: AbortSignal.timeout(8e3)
    });
    if (!response.ok) {
      return res.status(502).json({ error: `OpenChain API returned HTTP ${response.status}` });
    }
    const json = await response.json();
    const fnMap = json.result?.function ?? {};
    const resolved = {};
    for (const sel of unique) {
      const entries = fnMap[sel] ?? [];
      resolved[sel] = entries.map((item) => item?.name).filter((n) => typeof n === "string");
    }
    return res.json({ source: "openchain-live", resolved });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? `OpenChain lookup failed: ${err.message}` : "OpenChain lookup failed."
    });
  }
});
var depsAuditSchema = z.object({
  packageJson: z.string().min(2).max(2e5)
});
app.post("/api/deps/audit", async (req, res) => {
  const parsed = depsAuditSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Provide valid package.json text." });
  }
  let pkg;
  try {
    pkg = JSON.parse(parsed.data.packageJson);
  } catch {
    return res.status(400).json({ error: "Invalid JSON syntax in package.json input." });
  }
  const entries = [];
  for (const [name, version] of Object.entries(pkg.dependencies ?? {})) {
    if (typeof version === "string" && /^[a-zA-Z0-9@/_.-]+$/.test(name)) {
      entries.push({ name, declaredVersion: version, normalizedVersion: cleanSemver(version), section: "dependencies" });
    }
  }
  for (const [name, version] of Object.entries(pkg.devDependencies ?? {})) {
    if (typeof version === "string" && /^[a-zA-Z0-9@/_.-]+$/.test(name)) {
      entries.push({ name, declaredVersion: version, normalizedVersion: cleanSemver(version), section: "devDependencies" });
    }
  }
  const capped = entries.slice(0, 40);
  if (capped.length === 0) {
    return res.status(400).json({ error: "No dependencies or devDependencies found in JSON." });
  }
  const warnings = [];
  if (entries.length > 40) {
    warnings.push(`Showing first 40 of ${entries.length} declared packages (free-tier batch cap).`);
  }
  const osvMap = /* @__PURE__ */ new Map();
  try {
    const osvRes = await fetch("https://api.osv.dev/v1/querybatch", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "rea-workbench/7.1.0" },
      body: JSON.stringify({
        queries: capped.map((item) => ({
          package: { name: item.name, ecosystem: "npm" },
          version: item.normalizedVersion
        }))
      }),
      signal: AbortSignal.timeout(1e4)
    });
    if (osvRes.ok) {
      const osvData = await osvRes.json();
      const results = osvData.results ?? [];
      const vulnIdsToFetch = /* @__PURE__ */ new Set();
      results.forEach((entry) => {
        (entry.vulns ?? []).slice(0, 4).forEach((v) => {
          if (v.id) vulnIdsToFetch.add(v.id);
        });
      });
      const detailMap = /* @__PURE__ */ new Map();
      await Promise.all(
        Array.from(vulnIdsToFetch).slice(0, 16).map(async (id) => {
          try {
            const dRes = await fetch(`https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`, {
              headers: { "User-Agent": "rea-workbench/7.1.0" },
              signal: AbortSignal.timeout(4500)
            });
            if (!dRes.ok) return;
            const d = await dRes.json();
            const fixedIn = d.affected?.flatMap((a) => a.ranges ?? []).flatMap((r) => r.events ?? []).find((ev) => typeof ev.fixed === "string")?.fixed ?? null;
            detailMap.set(id, {
              summary: (d.summary || d.details || "Known npm security advisory").slice(0, 160),
              severity: d.database_specific?.severity || "Advisory",
              fixedIn
            });
          } catch {
          }
        })
      );
      results.forEach((entry, idx) => {
        const pkgName = capped[idx].name;
        const vulns = (entry.vulns ?? []).slice(0, 6).map((v) => {
          const id = v.id || "UNKNOWN";
          const detail = detailMap.get(id);
          return {
            id,
            summary: detail?.summary || (v.summary || "Security advisory reported by OSV.dev").slice(0, 160),
            severity: detail?.severity || "Advisory",
            fixedIn: detail?.fixedIn ?? null,
            url: v.id ? `https://osv.dev/vulnerability/${encodeURIComponent(v.id)}` : "https://osv.dev"
          };
        });
        osvMap.set(pkgName, vulns);
      });
    } else {
      warnings.push(`OSV.dev returned HTTP ${osvRes.status}; vulnerability details unavailable.`);
    }
  } catch (err) {
    warnings.push(err instanceof Error ? `OSV.dev request failed: ${err.message}` : "OSV.dev request failed.");
  }
  const items = await Promise.all(
    capped.map(async (item) => {
      let latestVersion = null;
      let license = null;
      let deprecated = null;
      try {
        const npmPath = item.name.startsWith("@") ? item.name.split("/").map(encodeURIComponent).join("/") : encodeURIComponent(item.name);
        const npmRes = await fetch(`https://registry.npmjs.org/${npmPath}/latest`, {
          headers: { Accept: "application/json", "User-Agent": "rea-workbench/7.1.0" },
          signal: AbortSignal.timeout(5e3)
        });
        if (npmRes.ok) {
          const meta = await npmRes.json();
          latestVersion = meta.version ?? null;
          license = typeof meta.license === "string" ? meta.license : meta.license?.type ?? null;
          deprecated = meta.deprecated ?? null;
        }
      } catch {
      }
      return {
        ...item,
        latestVersion,
        license,
        deprecated,
        vulnerabilities: osvMap.get(item.name) ?? []
      };
    })
  );
  const vulnerablePackages = items.filter((i) => i.vulnerabilities.length > 0).length;
  const totalVulnerabilities = items.reduce((acc, i) => acc + i.vulnerabilities.length, 0);
  const responsePayload = {
    scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
    packageCount: items.length,
    vulnerablePackages,
    totalVulnerabilities,
    items,
    sources: ["OSV.dev (keyless)", "npm Registry (keyless)"],
    warnings
  };
  return res.json(responsePayload);
});
var aiAnalyzeSchema = z.object({
  kind: z.enum(["javascript", "binary", "evm", "har", "dependencies"]),
  targetName: z.string().min(1).max(200),
  evidenceJson: z.string().min(2).max(4e4),
  question: z.string().max(600).optional()
});
app.post("/api/ai/analyze", async (req, res) => {
  const parsed = aiAnalyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid AI analysis payload." });
  }
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      error: "GEMINI_API_KEY is not configured on the server. All static analyzers and keyless APIs remain active; configure GEMINI_API_KEY in Settings > Secrets to enable AI synthesis."
    });
  }
  const userQuestion = parsed.data.question?.trim() || "Explain how this target behaves based strictly on the provided Evidence JSON, separate confirmed observations from unknowns, and suggest next local REA CLI commands.";
  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: "You are a senior reverse-engineering analyst assisting inside REA Workbench (morluto/rea v7.1.0). Ground every claim strictly in the provided Evidence JSON. Never invent functions, addresses, or behaviors not supported by the Evidence. Clearly separate confirmed findings from unknowns/limitations, and suggest accurate `npx -y rea-agents@7.1.0` commands for deeper local inspection.",
      input: `Target Kind: ${parsed.data.kind}
Target Name: ${parsed.data.targetName}
Analyst Question: ${userQuestion}

Evidence JSON:
${parsed.data.evidenceJson.slice(0, 24e3)}`,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            keyFindings: { type: "array", items: { type: "string" } },
            architectureNotes: { type: "array", items: { type: "string" } },
            unknownsAndLimits: { type: "array", items: { type: "string" } },
            nextCliCommands: { type: "array", items: { type: "string" } }
          },
          required: ["summary", "keyFindings", "architectureNotes", "unknownsAndLimits", "nextCliCommands"]
        }
      }
    });
    const text = interaction.output_text?.trim();
    if (!text) {
      return res.status(502).json({ error: "Gemini returned an empty response." });
    }
    const structured = JSON.parse(text);
    return res.json({
      ...structured,
      model: GEMINI_MODEL,
      generatedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upstream Gemini API error.";
    if (/429|RESOURCE_EXHAUSTED/i.test(message)) {
      return res.status(429).json({
        error: "Gemini free-tier quota exceeded (429). Wait briefly or switch to a billing-enabled key in Settings > Secrets."
      });
    }
    if (/403|400|API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
      return res.status(403).json({
        error: "Gemini API key rejected. Please check GEMINI_API_KEY in Settings > Secrets."
      });
    }
    return res.status(502).json({ error: `AI analysis failed: ${message}` });
  }
});
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    const fallbackDist = path.resolve(__dirname, "..", "dist");
    const staticRoot = fs.existsSync(distDir) ? distDir : fallbackDist;
    app.use(express.static(staticRoot));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(staticRoot, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`REA Workbench listening on http://0.0.0.0:${PORT} (${isProd ? "production" : "development"})`);
  });
}
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error("Failed to start REA Workbench server:", err);
    process.exit(1);
  });
}
var server_default = app;
export {
  app,
  server_default as default
};
