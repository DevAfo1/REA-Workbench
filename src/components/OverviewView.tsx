import { useState } from 'react';
import {
  ArrowRight,
  Binary,
  BookOpen,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  Network,
  PackageSearch,
} from 'lucide-react';
import type { HealthResponse, RepoIntelResponse } from '../lib/types';

export type NavSection =
  | 'overview'
  | 'javascript'
  | 'binary'
  | 'evm'
  | 'har'
  | 'dependencies'
  | 'evidence'
  | 'docs';

interface OverviewViewProps {
  repoIntel: RepoIntelResponse | null;
  health: HealthResponse | null;
  evidenceCount: number;
  onNavigate: (section: NavSection) => void;
}

const HERO_IMAGE = '/src/assets/images/rea_workbench_hero_1798025523090.jpg';

const WORKBENCH_TOOLS: Array<{
  id: NavSection;
  title: string;
  meta: string;
  description: string;
  icon: typeof Code2;
}> = [
  {
    id: 'javascript',
    title: 'JS & Electron AST Analyzer',
    meta: 'Local AST · Offline',
    description: 'Extract ES/CommonJS imports, Electron IPC channels, API endpoints, storage keys, source maps, and redacted secret alerts.',
    icon: Code2,
  },
  {
    id: 'binary',
    title: 'Binary & WASM Inspector',
    meta: 'Local Parser · Offline',
    description: 'Inspect ELF, PE, Mach-O, SQLite 3, ZIP/APK, and WebAssembly sections, imports, exports, Shannon entropy, and ASCII strings.',
    icon: Binary,
  },
  {
    id: 'evm',
    title: 'EVM Bytecode Decoder',
    meta: 'OpenChain API · No Key',
    description: 'Extract PUSH4 selectors, Solidity CBOR metadata and solc versions, opcode profiles, and resolve human-readable signatures.',
    icon: Cpu,
  },
  {
    id: 'har',
    title: 'HAR Network Trace Analyzer',
    meta: 'Local Parser · Offline',
    description: 'Cluster API origins, inspect request waterfalls, detect GraphQL operations, preview JSON keys, and flag auth headers safely.',
    icon: Network,
  },
  {
    id: 'dependencies',
    title: 'Dependency & CVE Audit',
    meta: 'OSV.dev & npm · No Key',
    description: 'Batch-scan package.json dependencies against real OSV.dev advisories, latest npm versions, licenses, and deprecation notices.',
    icon: PackageSearch,
  },
  {
    id: 'docs',
    title: 'MCP Setup & Deployment Hub',
    meta: 'rea-agents 7.1.0 · MIT',
    description: 'Generate ready-to-paste MCP configs for Claude Code, Cursor, VS Code, and Codex CLI alongside Docker and Cloud Run guides.',
    icon: BookOpen,
  },
];

export function OverviewView({ repoIntel, health, evidenceCount, onNavigate }: OverviewViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="space-y-8">
      {/* Architectural Hero Split */}
      <section className="grid gap-6 lg:grid-cols-12 items-stretch rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="lg:col-span-6 p-6 md:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              morluto/rea · Free-Tier Web Edition · v{health?.version ?? '7.1.0'}
            </p>
            <h1 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
              Reverse engineer apps, bundles, and binaries without paid licenses.
            </h1>
            <p className="mt-4 text-sm md:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
              An open-source web workbench bringing REA&apos;s free static analyzers to your browser—paired with keyless public intelligence APIs (OSV.dev, OpenChain, npm Registry, GitHub) and server-side Gemini explanations.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('javascript')}
              className="inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2.5 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Start JS Analysis</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('docs')}
              className="inline-flex items-center gap-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>MCP &amp; Deploy Docs</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-[320px] bg-slate-100 dark:bg-slate-800 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800">
          {!imgFailed ? (
            <img
              src={HERO_IMAGE}
              alt="Isometric architectural diagram of a modular reverse engineering workbench"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900">
              <Binary className="h-12 w-12 text-[#1D4ED8] dark:text-[#60A5FA]" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                Modular Static Analysis Pipeline
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                AST · WASM · ELF · EVM · HAR · OSV
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Live Repository & Tier Metrics Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Upstream Repository</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <a
              href={repoIntel?.htmlUrl ?? 'https://github.com/morluto/rea'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-base font-semibold text-slate-900 dark:text-white hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
            >
              <span>{repoIntel?.fullName ?? 'morluto/rea'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {repoIntel?.license ?? 'MIT'} license · {repoIntel?.latestRelease?.tag ?? 'v7.1.0'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">GitHub Stars</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {repoIntel && repoIntel.source === 'github-live' ? repoIntel.stars.toLocaleString() : 'Public API'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {repoIntel && repoIntel.source === 'github-live'
              ? `${repoIntel.forks.toLocaleString()} forks · live`
              : repoIntel?.note
                ? 'Offline snapshot active'
                : 'Loading live metadata'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Free Integrations</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {health?.services.geminiConfigured ? '5 Active' : '4 Active'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            OSV · OpenChain · npm · GitHub{health?.services.geminiConfigured ? ' · Gemini' : ''}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Saved Evidence</p>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {evidenceCount}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('evidence')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              <Database className="h-3.5 w-3.5" />
              <span>Open</span>
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Stored locally in browser
          </p>
        </div>
      </section>

      {/* Free-Tier Analyzers Grid */}
      <section>
        <div className="flex items-end justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Free-Tier Analysis Modules
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Every module runs locally in Node.js/browser or against keyless public APIs.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {WORKBENCH_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onNavigate(tool.id)}
                className="group text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-[#1D4ED8]/50 dark:hover:border-[#60A5FA]/50 transition-colors cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500 dark:text-slate-400">{tool.meta}</span>
                    <Icon className="h-4 w-4 text-slate-400 group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA] transition-colors" />
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                    {tool.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {tool.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
                  <span>Launch module</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Free vs Local Native Engine Summary */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 md:p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          How This Web Workbench Pairs With Upstream morluto/rea
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Workflow</th>
                <th className="py-2.5 pr-4 font-medium">Web Workbench (Deployed)</th>
                <th className="py-2.5 pr-4 font-medium">Local CLI / MCP (Free Providers)</th>
                <th className="py-2.5 font-medium">License / Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">JS / Electron / TS</td>
                <td className="py-2.5 pr-4">Full AST, IPC, URLs, sinks, redacted secrets</td>
                <td className="py-2.5 pr-4 font-mono">analyze-javascript-application</td>
                <td className="py-2.5">MIT · Free</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">Binary / WASM / SQLite</td>
                <td className="py-2.5 pr-4">Headers, WASM exports, entropy, strings, hex</td>
                <td className="py-2.5 pr-4">Ghidra, Rizin, WABT, JADX</td>
                <td className="py-2.5">OSS · Free</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">EVM Bytecode</td>
                <td className="py-2.5 pr-4">PUSH4 selectors, CBOR solc metadata, OpenChain</td>
                <td className="py-2.5 pr-4">evmole (built into REA)</td>
                <td className="py-2.5">Keyless · Free</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">Dependencies &amp; CVEs</td>
                <td className="py-2.5 pr-4">Live OSV.dev batch + npm Registry metadata</td>
                <td className="py-2.5 pr-4">Local lockfile / ASAR manifest</td>
                <td className="py-2.5">Keyless · Free</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">AI Explanation</td>
                <td className="py-2.5 pr-4">Server-side Gemini (<span className="font-mono">gemini-helium</span>)</td>
                <td className="py-2.5 pr-4">Any MCP agent (Claude, Cursor, Codex)</td>
                <td className="py-2.5">Free tier</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
