import { useRef, useState } from 'react';
import { Upload, Play, FileCode2, AlertTriangle } from 'lucide-react';
import { analyzeJavaScript } from '../lib/jsAnalyzer';
import { SAMPLE_ELECTRON_JS, SAMPLE_MINIFIED_JS } from '../lib/samples';
import type { AiExplanation, EvidenceRecord, JsAnalysisResult } from '../lib/types';
import { createEvidenceId } from '../lib/evidenceStore';
import { AiInsightPanel } from './AiInsightPanel';
import { CopyButton } from './CopyButton';

interface JsAnalyzerViewProps {
  geminiConfigured: boolean;
  onSaveEvidence: (record: EvidenceRecord) => void;
  onUpdateEvidenceAi: (id: string, explanation: AiExplanation) => void;
}

type ResultTab = 'findings' | 'ipc' | 'endpoints' | 'imports' | 'symbols';

export function JsAnalyzerView({
  geminiConfigured,
  onSaveEvidence,
  onUpdateEvidenceAi,
}: JsAnalyzerViewProps) {
  const [fileName, setFileName] = useState('electron-main.ts');
  const [source, setSource] = useState('');
  const [result, setResult] = useState<JsAnalysisResult | null>(null);
  const [evidenceId, setEvidenceId] = useState<string | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiExplanation | undefined>();
  const [activeTab, setActiveTab] = useState<ResultTab>('findings');
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const runAnalysis = (code: string, name: string) => {
    if (!code.trim()) {
      setError('Paste JavaScript/TypeScript source code or load a sample first.');
      return;
    }
    setError(null);
    const analysis = analyzeJavaScript(code, name);
    setResult(analysis);
    setAiExplanation(undefined);
    const id = createEvidenceId('javascript');
    setEvidenceId(id);
    onSaveEvidence({
      id,
      kind: 'javascript',
      title: `JS Analysis: ${name}`,
      targetName: name,
      createdAt: new Date().toISOString(),
      summaryLine: `${analysis.metrics.imports} imports · ${analysis.metrics.ipcChannels} IPC · ${analysis.metrics.endpoints} endpoints · ${analysis.findings.length} alerts`,
      payload: analysis,
    });
    if (analysis.findings.length > 0) setActiveTab('findings');
    else if (analysis.ipc.length > 0) setActiveTab('ipc');
    else setActiveTab('imports');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      setError('File exceeds 1.5 MB browser AST cap. Use `npx rea-agents analyze-javascript-application` for large bundles.');
      return;
    }
    const text = await file.text();
    setFileName(file.name);
    setSource(text);
    runAnalysis(text, file.name);
  };

  const loadSample = (kind: 'electron' | 'minified') => {
    const name = kind === 'electron' ? 'electron-main.ts' : 'session-chunk.min.js';
    const text = kind === 'electron' ? SAMPLE_ELECTRON_JS : SAMPLE_MINIFIED_JS;
    setFileName(name);
    setSource(text);
    runAnalysis(text, name);
  };

  return (
    <div className="space-y-6">
      {/* Header & Input */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              JS &amp; Electron AST Analyzer
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Powered by <span className="font-mono">@babel/parser</span> · Extracts imports, Electron IPC bridges, API endpoints, storage keys, and redacted secrets
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadSample('electron')}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Electron Sample
            </button>
            <button
              type="button"
              onClick={() => loadSample('minified')}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Minified Sample
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".js,.mjs,.cjs,.ts,.tsx,.jsx,.json"
              onChange={handleFileUpload}
              className="hidden"
              aria-label="Upload JavaScript file"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 flex-1">
            <label htmlFor="js-target-name" className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
              Target name
            </label>
            <input
              id="js-target-name"
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="max-w-xs flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => runAnalysis(source, fileName || 'bundle.js')}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Analyze Source</span>
          </button>
        </div>

        <label htmlFor="js-source-input" className="sr-only">
          JavaScript or TypeScript source code
        </label>
        <textarea
          id="js-source-input"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          placeholder="Paste JavaScript, TypeScript, JSX, or Electron main/preload bundle code here..."
          spellCheck={false}
          className="mt-3 h-52 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
        />

        {error && (
          <div role="alert" className="mt-3 flex items-center gap-2 text-xs text-red-700 dark:text-red-400">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {!result && (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
          <FileCode2 className="h-8 w-8 mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
            No JS evidence captured yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Load the Electron sample, upload a file, or paste code above to inspect its AST structure.
          </p>
        </div>
      )}

      {result && (
        <>
          {/* Compact Metrics Strip */}
          <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
            {[
              { label: 'AST Nodes', value: result.metrics.astNodes.toLocaleString() },
              { label: 'Functions', value: result.metrics.functions.toLocaleString() },
              { label: 'Imports', value: result.metrics.imports.toLocaleString() },
              { label: 'IPC Channels', value: result.metrics.ipcChannels.toLocaleString() },
              { label: 'Endpoints', value: result.metrics.endpoints.toLocaleString() },
              { label: 'Alerts', value: result.findings.length.toLocaleString() },
            ].map((m) => (
              <div key={m.label} className="p-4">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</p>
                <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                  {m.value}
                </p>
              </div>
            ))}
          </section>

          {/* Evidence Tables */}
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-slate-100 dark:bg-slate-800" role="tablist" aria-label="Analysis results">
                {(
                  [
                    { id: 'findings', label: `Alerts (${result.findings.length})` },
                    { id: 'ipc', label: `Electron IPC (${result.ipc.length})` },
                    { id: 'endpoints', label: `Endpoints (${result.endpoints.length})` },
                    { id: 'imports', label: `Imports (${result.imports.length})` },
                    { id: 'symbols', label: `Symbols (${result.symbols.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{result.language}</span>
                {result.sourceMapUrl && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">map: {result.sourceMapUrl}</span>
                  </>
                )}
                <CopyButton text={JSON.stringify(result, null, 2)} label="Copy JSON" />
              </div>
            </div>

            <div className="p-4 overflow-x-auto">
              {activeTab === 'findings' && (
                result.findings.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                    No static risk patterns or secret-like literals detected.
                  </p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 pr-4 font-medium">Severity</th>
                        <th className="py-2 pr-4 font-medium">Category</th>
                        <th className="py-2 pr-4 font-medium">Finding</th>
                        <th className="py-2 font-medium text-right">Line</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {result.findings.map((f, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className={`py-2.5 pr-4 font-medium uppercase ${
                            f.severity === 'high'
                              ? 'text-red-700 dark:text-red-400'
                              : f.severity === 'warning'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-400'
                          }`}>
                            {f.severity}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">{f.category}</td>
                          <td className="py-2.5 pr-4 text-slate-900 dark:text-slate-100">
                            {f.message}
                            {f.snippet && (
                              <span className="ml-2 font-mono text-[11px] text-slate-500">{f.snippet}</span>
                            )}
                          </td>
                          <td className="py-2.5 font-mono text-right text-slate-500 tabular-nums">{f.line}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}

              {activeTab === 'ipc' && (
                result.ipc.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No Electron IPC channel registrations detected.</p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 pr-4 font-medium">Channel</th>
                        <th className="py-2 pr-4 font-medium">Direction</th>
                        <th className="py-2 pr-4 font-medium">API</th>
                        <th className="py-2 font-medium text-right">Line</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {result.ipc.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className="py-2.5 pr-4 font-mono text-slate-900 dark:text-slate-100">{item.channel}</td>
                          <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">{item.direction}</td>
                          <td className="py-2.5 pr-4 font-mono text-slate-600 dark:text-slate-400">{item.api}</td>
                          <td className="py-2.5 font-mono text-right text-slate-500 tabular-nums">{item.line}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}

              {activeTab === 'endpoints' && (
                result.endpoints.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No HTTP, WebSocket, or API path literals found.</p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 pr-4 font-medium">Type</th>
                        <th className="py-2 pr-4 font-medium">Endpoint</th>
                        <th className="py-2 font-medium text-right">Line</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {result.endpoints.map((ep, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">{ep.kind}</td>
                          <td className="py-2.5 pr-4 font-mono text-slate-900 dark:text-slate-100 break-all">{ep.value}</td>
                          <td className="py-2.5 font-mono text-right text-slate-500 tabular-nums">{ep.line}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}

              {activeTab === 'imports' && (
                result.imports.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No module imports or require calls detected.</p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 pr-4 font-medium">Module</th>
                        <th className="py-2 pr-4 font-medium">Kind</th>
                        <th className="py-2 font-medium text-right">Line</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {result.imports.map((imp, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className="py-2.5 pr-4 font-mono text-slate-900 dark:text-slate-100">{imp.source}</td>
                          <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">{imp.kind}</td>
                          <td className="py-2.5 font-mono text-right text-slate-500 tabular-nums">{imp.line}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}

              {activeTab === 'symbols' && (
                result.symbols.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No named functions, classes, or exports detected.</p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 pr-4 font-medium">Symbol</th>
                        <th className="py-2 pr-4 font-medium">Kind</th>
                        <th className="py-2 font-medium text-right">Line</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {result.symbols.map((sym, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className="py-2.5 pr-4 font-mono text-slate-900 dark:text-slate-100">{sym.name}</td>
                          <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-400">{sym.kind}</td>
                          <td className="py-2.5 font-mono text-right text-slate-500 tabular-nums">{sym.line}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}
            </div>

            {result.storageKeys.length > 0 && (
              <div className="border-t border-slate-200 dark:border-slate-800 px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                Storage keys observed:{' '}
                <span className="font-mono text-slate-900 dark:text-slate-100">
                  {result.storageKeys.map((s) => `${s.key} (${s.api})`).join(' · ')}
                </span>
              </div>
            )}
          </section>

          <AiInsightPanel
            kind="javascript"
            targetName={fileName}
            evidencePayload={result}
            existingExplanation={aiExplanation}
            geminiConfigured={geminiConfigured}
            onExplanationReady={(exp) => {
              setAiExplanation(exp);
              if (evidenceId) onUpdateEvidenceAi(evidenceId, exp);
            }}
          />
        </>
      )}
    </div>
  );
}
