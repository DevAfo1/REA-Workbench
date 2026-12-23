import { useState } from 'react';
import { ExternalLink, Terminal } from 'lucide-react';
import {
  FREE_PROVIDERS,
  MCP_AGENTS,
  REA_PACKAGE_VERSION,
  generateMcpConfig,
  type McpAgentId,
  type ReaProviderId,
} from '../lib/mcpConfig';
import type { HealthResponse } from '../lib/types';
import { CopyButton } from './CopyButton';

interface SetupDocsViewProps {
  health: HealthResponse | null;
}

const DOCKER_DEPLOY = `docker build -t rea-workbench .
docker run --rm -p 3000:3000 \\
  -e GEMINI_API_KEY="your_free_gemini_key" \\
  -e APP_URL="http://localhost:3000" \\
  rea-workbench`;

const CLOUD_RUN_DEPLOY = `gcloud run deploy rea-workbench \\
  --source . \\
  --region us-central1 \\
  --allow-unauthenticated \\
  --port 3000 \\
  --memory 512Mi \\
  --min-instances 0 \\
  --set-env-vars "NODE_ENV=production" \\
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest"`;

const LOCAL_CLI_SNIPPET = `# 1. Install dependencies & configure env
npm install
cp .env.example .env

# 2. Run pure-logic unit tests
npm test

# 3. Start full-stack workbench on http://localhost:3000
npm run dev

# 4. Run upstream morluto/rea CLI directly on local apps
npx -y rea-agents@${REA_PACKAGE_VERSION} analyze-javascript-application /path/to/app --json`;

export function SetupDocsView({ health }: SetupDocsViewProps) {
  const [agent, setAgent] = useState<McpAgentId>('claude-code');
  const [provider, setProvider] = useState<ReaProviderId>('builtin');
  const [projectScoped, setProjectScoped] = useState(true);

  const generated = generateMcpConfig(agent, provider, projectScoped);

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Setup, MCP Configuration &amp; Deployment Docs
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Complete setup guide for <span className="font-mono">morluto/rea v{REA_PACKAGE_VERSION}</span> and deploying this free-tier web workbench anywhere.
        </p>
      </section>

      {/* Interactive MCP Config Generator */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            01. Interactive MCP Config Generator
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configure your local AI coding agent to connect directly to <span className="font-mono">rea-agents@{REA_PACKAGE_VERSION}</span> using free analysis engines.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="mcp-agent-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Coding Agent
            </label>
            <select
              id="mcp-agent-select"
              value={agent}
              onChange={(e) => setAgent(e.target.value as McpAgentId)}
              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#1D4ED8] focus:outline-none"
            >
              {MCP_AGENTS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="mcp-provider-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Free Analysis Provider
            </label>
            <select
              id="mcp-provider-select"
              value={provider}
              onChange={(e) => setProvider(e.target.value as ReaProviderId)}
              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#1D4ED8] focus:outline-none"
            >
              {FREE_PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.license})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={projectScoped}
                onChange={(e) => setProjectScoped(e.target.checked)}
                className="rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              <span>Project-scoped config (Claude Code)</span>
            </label>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Quick Setup Command
              </span>
              <CopyButton text={generated.cliCommand} label="Copy Command" />
            </div>
            <div className="flex items-center gap-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 overflow-x-auto">
              <Terminal className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <code className="text-xs text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {generated.cliCommand}
              </code>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Manual Config (<span className="font-mono">{generated.configPath}</span>)
              </span>
              <CopyButton text={generated.jsonConfig} label="Copy Config" />
            </div>
            <pre className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto">
              {generated.jsonConfig}
            </pre>
            <p className="mt-1.5 text-[11px] text-slate-500">{generated.notes}</p>
          </div>
        </div>
      </section>

      {/* Free API Keys & Quotas Matrix */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          02. Free API Keys &amp; Public Data Integrations
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Environment variables are documented in <span className="font-mono">.env.example</span> and read exclusively on the Node.js server.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-4 font-medium">Service</th>
                <th className="py-2 pr-4 font-medium">Env Variable</th>
                <th className="py-2 pr-4 font-medium">Runtime Status</th>
                <th className="py-2 pr-4 font-medium">Free Tier Allowance</th>
                <th className="py-2 font-medium">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">Gemini API (gemini-helium)</td>
                <td className="py-2.5 pr-4 font-mono">GEMINI_API_KEY</td>
                <td className="py-2.5 pr-4">
                  {health?.services.geminiConfigured ? 'Configured on server' : 'Not set (optional)'}
                </td>
                <td className="py-2.5 pr-4">Free tier via Google AI Studio</td>
                <td className="py-2.5">
                  <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#60A5FA] hover:underline">
                    <span>AI Studio</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">OSV.dev Vulnerability DB</td>
                <td className="py-2.5 pr-4 font-mono">None</td>
                <td className="py-2.5 pr-4 text-emerald-700 dark:text-emerald-400">Active (keyless)</td>
                <td className="py-2.5 pr-4">Public batch query API</td>
                <td className="py-2.5">
                  <a href="https://osv.dev" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#60A5FA] hover:underline">
                    <span>osv.dev</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">OpenChain 4byte Signatures</td>
                <td className="py-2.5 pr-4 font-mono">None</td>
                <td className="py-2.5 pr-4 text-emerald-700 dark:text-emerald-400">Active (keyless)</td>
                <td className="py-2.5 pr-4">Public EVM selector lookup</td>
                <td className="py-2.5">
                  <a href="https://openchain.xyz/signatures" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#60A5FA] hover:underline">
                    <span>openchain.xyz</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">npm Registry API</td>
                <td className="py-2.5 pr-4 font-mono">None</td>
                <td className="py-2.5 pr-4 text-emerald-700 dark:text-emerald-400">Active (keyless)</td>
                <td className="py-2.5 pr-4">Public package metadata &amp; licenses</td>
                <td className="py-2.5">
                  <a href="https://registry.npmjs.org" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#60A5FA] hover:underline">
                    <span>npmjs.org</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">GitHub REST API</td>
                <td className="py-2.5 pr-4 font-mono">GITHUB_TOKEN (opt.)</td>
                <td className="py-2.5 pr-4 text-emerald-700 dark:text-emerald-400">
                  {health?.services.githubTokenConfigured ? 'Active (5,000/hr)' : 'Active (60/hr keyless)'}
                </td>
                <td className="py-2.5 pr-4">60 req/hr keyless · 5,000/hr w/ PAT</td>
                <td className="py-2.5">
                  <a href="https://github.com/morluto/rea" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#60A5FA] hover:underline">
                    <span>morluto/rea</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Deployment Guides */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            03. Easy Deployment Commands
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Full instructions are also saved in <span className="font-mono">README.md</span>, <span className="font-mono">DEPLOYMENT.md</span>, and <span className="font-mono">Dockerfile</span> at the repository root.
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Local Development &amp; CLI</h3>
            <CopyButton text={LOCAL_CLI_SNIPPET} label="Copy" />
          </div>
          <pre className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto">
            {LOCAL_CLI_SNIPPET}
          </pre>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Docker (Any Container Host)</h3>
              <CopyButton text={DOCKER_DEPLOY} label="Copy" />
            </div>
            <pre className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto">
              {DOCKER_DEPLOY}
            </pre>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Google Cloud Run (Free Tier)</h3>
              <CopyButton text={CLOUD_RUN_DEPLOY} label="Copy" />
            </div>
            <pre className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto">
              {CLOUD_RUN_DEPLOY}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
