# REA Workbench (Free-Tier Edition)

A full-stack web workbench built on top of the open-source **[morluto/rea](https://github.com/morluto/rea)** (`rea-agents@7.1.0`, MIT License) ecosystem. It runs REA's **free-tier static reverse engineering workflows** directly in the browser and Node.js server—with **no paid decompiler licenses** (no Hopper or IDA Pro required) and **100% free / keyless public APIs**.

## Included Free-Tier Features

| Module | What It Does | Engine / API Cost |
| --- | --- | --- |
| **JS & Electron AST Analyzer** | Parses JS/TS/JSX bundles via `@babel/parser`, extracts imports/requires, Electron IPC channels (`ipcMain.handle`, `ipcRenderer.invoke`, `contextBridge`), HTTP/WebSocket endpoints, storage keys, secret-pattern alerts, source map links, and cyclomatic stats | Local (Free, offline) |
| **Binary & WASM Inspector** | Detects ELF, PE/COFF, Mach-O (incl. universal fat), WebAssembly (`.wasm`), ZIP/APK/JAR/ASAR, SQLite 3, PDF, and PNG headers; parses WASM sections and exports/imports, ELF machine/bitness/type, Shannon entropy profile, and printable ASCII/UTF-8 strings | Local (Free, offline) |
| **EVM Bytecode & Selector Decoder** | Extracts `PUSH4` 4-byte function selectors, locates Solidity CBOR metadata trailers & IPFS CIDv0 markers, and resolves selectors to Solidity signatures | [OpenChain Signature DB](https://api.openchain.xyz) (Free, no key) |
| **HAR / Network Trace Analyzer** | Parses `.har` captures, computes request waterfall timings, status distribution, API endpoint clustering, redacted authorization headers, and JSON/GraphQL payload inspection | Local (Free, offline) |
| **Dependency & CVE Audit** | Scans `package.json` dependencies against known vulnerabilities and fetches latest version/license metadata | [OSV.dev](https://osv.dev) & [npm Registry](https://registry.npmjs.org) (Free, no key) |
| **AI Evidence Explainer** | Explains structured Evidence JSON (control flow, IPC boundaries, unknown facts, clean-room specs) using `gemini-helium` server-side | Gemini API Free Tier (`GEMINI_API_KEY`) |
| **Evidence Ledger** | Persists analysis snapshots in browser `localStorage`, supports JSON export/import and Markdown report copy | Local (Free, no account) |
| **MCP Setup & Deployment Hub** | Interactive config generator for `rea-agents@7.1.0` across Claude Code, Claude Desktop, Cursor, VS Code, Codex CLI, and Generic MCP | Built-in docs |

## Quick Start (Local)

Requires **Node.js 22+** and **npm**.

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template
cp .env.example .env

# 3. (Optional) Add a free Gemini API key in .env for AI explanations
# Get one free at https://aistudio.google.com/apikey
# All other analyzers and APIs work with zero keys!

# 4. Run development server on http://localhost:3000
npm run dev
```

Run pure-logic unit tests:

```bash
npm test
```

Production build & start:

```bash
npm run build
npm start
```

## Using the Upstream `morluto/rea` CLI & MCP Server

To run the full local CLI/MCP server from `morluto/rea` alongside your coding agent:

```bash
# Interactive setup (backs up existing client config first)
npx rea-agents setup

# Or one-off static JS/Electron analysis returning JSON Evidence
npx -y rea-agents@7.1.0 analyze-javascript-application /path/to/app --json

# Check local MCP adapter health
npx -y rea-agents@7.1.0 mcp doctor
```

## Free API Keys Reference

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the complete deployment guide covering AI Studio, Google Cloud Run, Docker, Render, Railway, and Fly.io.

## License

MIT — Upstream REA repository by [morluto](https://github.com/morluto/rea).
