# Deployment Guide — REA Workbench (Free Tier)

This guide walks through deploying **REA Workbench** with zero paid licenses and minimal/free cloud infrastructure.

---

## 1. Free API Keys & Quotas Matrix

| Service | Env Variable | Key Required? | Free Tier Limit | Sign-Up URL |
| --- | --- | --- | --- | --- |
| **Google Gemini API (`gemini-helium`)** | `GEMINI_API_KEY` | Yes (server-side only) | Free tier quota via Google AI Studio (model `gemini-helium`, `store: false`) | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| **OSV.dev Vulnerability DB** | None | No | Public batch query API, no key required | [osv.dev](https://osv.dev) |
| **OpenChain 4byte Signatures** | None | No | Public EVM selector lookup API, no key required | [openchain.xyz](https://openchain.xyz/signatures) |
| **npm Registry API** | None | No | Public package metadata endpoint, no key required | [registry.npmjs.org](https://registry.npmjs.org) |
| **GitHub Public REST API** | `GITHUB_TOKEN` (optional) | Optional | 60 req/hr keyless · 5,000 req/hr with free read-only PAT | [github.com/settings/tokens](https://github.com/settings/tokens) |

> **Security note:** Never prefix `GEMINI_API_KEY` or `GITHUB_TOKEN` with `VITE_`. Both are read strictly inside the Express backend (`server.ts`) so credentials are never bundled into client JavaScript.

---

## 2. Option A: Deploy via Google AI Studio (Fastest)

1. Open this app in Google AI Studio Build.
2. In **Settings → Secrets**, verify `GEMINI_API_KEY` is configured (AI Studio injects it automatically along with `APP_URL`).
3. Click **Publish** to deploy directly to a managed Cloud Run URL on port `3000`.

---

## 3. Option B: Deploy with Docker (Any Free Host)

Build and run the included multi-stage container:

```bash
docker build -t rea-workbench .
docker run --rm -p 3000:3000 \
  -e GEMINI_API_KEY="your_free_gemini_key" \
  -e APP_URL="http://localhost:3000" \
  rea-workbench
```

Test the health endpoint:

```bash
curl http://localhost:3000/api/health
```

---

## 4. Option C: Google Cloud Run (Free Tier Eligible)

```bash
export PROJECT_ID="your-gcp-project-id"
export REGION="us-central1"

gcloud run deploy rea-workbench \
  --source . \
  --project "$PROJECT_ID" \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --port 3000 \
  --memory 512Mi \
  --cpu 1 \
  --min-instances 0 \
  --max-instances 3 \
  --set-env-vars "NODE_ENV=production" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest"
```

---

## 5. Option D: Render / Railway / Fly.io (Free/Hobby Tiers)

### Render (Web Service)
- **Build Command:** `npm ci && npm run build`
- **Start Command:** `npm start`
- **Environment Variables:** `NODE_ENV=production`, `PORT=3000`, `GEMINI_API_KEY=<key>`
- **Health Check Path:** `/api/health`

### Fly.io
```bash
fly launch --no-deploy
fly secrets set GEMINI_API_KEY="your_free_gemini_key"
fly deploy
```

### Railway
Connect your GitHub fork of this repo; Railway automatically detects `Dockerfile` or `package.json` (`npm run build` + `npm start`). Set `GEMINI_API_KEY` in the Variables panel.

### Vercel (GitHub Import)
The repo includes `vercel.json` and `api/index.ts` so the Vite frontend builds to `dist/` and all `/api/*` routes run as a serverless Express function automatically.

1. Push this repository to GitHub.
2. In Vercel, click **Add New → Project** and import the GitHub repo (select team `afo12` if applicable).
3. Keep the detected defaults from `vercel.json` (`buildCommand: vite build`, `outputDirectory: dist`).
4. Under **Settings → Environment Variables**, add:
   - `GEMINI_API_KEY` (optional, enables server-side Gemini `gemini-helium` explanations)
   - `GITHUB_TOKEN` (optional, raises GitHub public API quota from 60 to 5,000 req/hr)
5. Click **Deploy**.

---

## 6. Upstream `morluto/rea` Local CLI + Free Native Engines

For deep binary decompilation beyond the browser workbench, pair `rea-agents@7.1.0` with **free & open-source** local providers:

| Tool | Targets | Cost | Install Hint |
| --- | --- | --- | --- |
| **Built-in JS/Electron/WASM/EVM** | JS apps, Electron ASAR, `.wasm`, EVM bytecode, SQLite, HAR | Free (included) | `npx rea-agents@7.1.0` |
| **Ghidra** | ELF, PE, Mach-O, firmware, ARM/x86/MIPS | Free / Apache 2.0 | [ghidra-sre.org](https://ghidra-sre.org) |
| **Rizin / Cutter** | Native binaries, live Linux debugging | Free / LGPL | `brew install rizin` or apt |
| **WABT** | WebAssembly disassembly (`wasm2wat`) | Free / Apache 2.0 | `brew install wabt` or apt |
| **Frida** | Dynamic hooking & runtime memory tracing | Free / wxWindows | `pip install frida-tools` |
| **JADX** | Android APK/DEX decompilation | Free / Apache 2.0 | `brew install jadx` |

---

## 7. Verification Checklist

1. `npm test` — All pure-logic unit tests pass (`node:test` via `tsx`).
2. `npm run build` — Vite client bundle compiles cleanly with zero TypeScript errors.
3. `GET /api/health` — Returns `{ "status": "ok", "version": "7.1.0", "services": { ... } }`.
4. `POST /api/ai/analyze` — Returns structured explanation when `GEMINI_API_KEY` is configured (or HTTP `503` with clear message if omitted).
5. `POST /api/evm/lookup` — Resolves 4-byte selectors via OpenChain without any API key.
6. `POST /api/deps/audit` — Queries OSV.dev & npm Registry without any API key.

---

## 8. Troubleshooting

- **`429 RESOURCE_EXHAUSTED` from Gemini API**: Free tier rate limit reached. Wait briefly or upgrade key quota in Google AI Studio.
- **`403 / 400 API_KEY_INVALID` from Gemini API**: Verify `GEMINI_API_KEY` in `.env` or **Settings → Secrets**.
- **GitHub API `403 rate limit exceeded`**: Unauthenticated GitHub quota (60 req/hr) was hit. Provide an optional read-only `GITHUB_TOKEN` server-side or retry later.
- **Port mismatch in containers**: Ensure `PORT=3000` (the server binds to `0.0.0.0:${PORT || 3000}`).
