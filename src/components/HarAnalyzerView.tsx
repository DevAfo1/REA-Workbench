import { useRef, useState } from 'react';
import { Network, Play, Upload, AlertTriangle } from 'lucide-react';
import { analyzeHar } from '../lib/harAnalyzer';
import { SAMPLE_HAR_CAPTURE } from '../lib/samples';
import { createEvidenceId } from '../lib/evidenceStore';
import type { AiExplanation, EvidenceRecord, HarAnalysisResult } from '../lib/types';
import { AiInsightPanel } from './AiInsightPanel';
import { CopyButton } from './CopyButton';

interface HarAnalyzerViewProps {
  geminiConfigured: boolean;
  onSaveEvidence: (record: EvidenceRecord) => void;
  onUpdateEvidenceAi: (id: string, explanation: AiExplanation) => void;
}

export function HarAnalyzerView({
  geminiConfigured,
  onSaveEvidence,
  onUpdateEvidenceAi,
}: HarAnalyzerViewProps) {
  const [rawInput, setRawInput] = useState('');
  const [targetName, setTargetName] = useState('capture.har');
  const [result, setResult] = useState<HarAnalysisResult | null>(null);
  const [evidenceId, setEvidenceId] = useState<string | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiExplanation | undefined>();
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const runParse = (raw: string, name: string) => {
    setError(null);
    if (!raw.trim()) {
      setError('Paste HAR JSON or upload a .har file first.');
      return;
    }
    try {
      const analysis = analyzeHar(raw);
      setResult(analysis);
      setAiExplanation(undefined);
      const id = createEvidenceId('har');
      setEvidenceId(id);
      onSaveEvidence({
        id,
        kind: 'har',
        title: `HAR Trace: ${name}`,
        targetName: name,
        createdAt: new Date().toISOString(),
        summaryLine: `${analysis.entryCount} requests · ${analysis.origins.length} origins · ${analysis.graphqlCount} GraphQL`,
        payload: analysis,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse HAR JSON.');
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5_000_000) {
      setError('HAR file exceeds 5 MB browser cap.');
      return;
    }
    const text = await file.text();
    setTargetName(file.name);
    setRawInput(text);
    runParse(text, file.name);
  };

  const maxSpan = result
    ? Math.max(1, ...result.entries.map((e) => e.offsetMs + e.durationMs), result.totalDurationMs)
    : 1;

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              HAR / Network Trace Analyzer
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Parses HTTP Archive captures offline · Clusters origins, detects GraphQL operations, redacts auth headers
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTargetName('sample-session.har');
                setRawInput(SAMPLE_HAR_CAPTURE);
                runParse(SAMPLE_HAR_CAPTURE, 'sample-session.har');
              }}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Load Sample HAR
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".har,.json"
              onChange={handleUpload}
              className="hidden"
              aria-label="Upload HAR file"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload .har</span>
            </button>
            <button
              type="button"
              onClick={() => runParse(rawInput, targetName)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] px-3.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Analyze Trace</span>
            </button>
          </div>
        </div>

        <label htmlFor="har-json-input" className="sr-only">
          HAR JSON content
        </label>
        <textarea
          id="har-json-input"
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          placeholder='{ "log": { "entries": [...] } }'
          spellCheck={false}
          className="mt-3 h-36 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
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
          <Network className="h-8 w-8 mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
            No network trace analyzed yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Load the sample HAR capture or upload one exported from browser DevTools Network tab.
          </p>
        </div>
      )}

      {result && (
        <>
          <section className="grid grid-cols-2 sm:grid-cols-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="p-4">
              <p className="text-[11px] text-slate-500">Requests</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{result.entryCount}</p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-500">Total Payload</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                {(result.totalBytes / 1024).toFixed(1)} KB
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-500">GraphQL Ops</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{result.graphqlCount}</p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-500">Redacted Auth Hits</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{result.authHeaderCount}</p>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Request Waterfall &amp; Endpoints</h2>
              <CopyButton text={JSON.stringify(result, null, 2)} label="Copy JSON" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-3 font-medium">Method</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 font-medium">Endpoint / Op</th>
                    <th className="py-2 pr-3 font-medium w-44">Timeline</th>
                    <th className="py-2 font-medium text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {result.entries.map((entry) => {
                    const leftPct = Math.min(95, Math.round((entry.offsetMs / maxSpan) * 100));
                    const widthPct = Math.max(3, Math.min(100 - leftPct, Math.round((entry.durationMs / maxSpan) * 100)));
                    const statusColor =
                      entry.status >= 400
                        ? 'text-red-700 dark:text-red-400'
                        : entry.status >= 300
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400';
                    return (
                      <tr key={entry.index}>
                        <td className="py-2.5 pr-3 font-mono font-medium text-slate-900 dark:text-slate-100">{entry.method}</td>
                        <td className={`py-2.5 pr-3 font-mono tabular-nums font-medium ${statusColor}`}>{entry.status}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-mono text-slate-800 dark:text-slate-200 break-all">{entry.pathname}</div>
                          <div className="text-[11px] text-slate-500">
                            {entry.origin}
                            {entry.graphqlOperation ? ` · GraphQL: ${entry.graphqlOperation}` : ''}
                            {entry.redactedAuthHeader ? ' · Auth header redacted' : ''}
                            {entry.responseKeys.length > 0 ? ` · Keys: ${entry.responseKeys.slice(0, 4).join(', ')}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="h-2.5 w-full rounded bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                            <div
                              className="h-full rounded bg-[#1D4ED8] dark:bg-[#3B82F6] absolute top-0"
                              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-2.5 font-mono text-right text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {entry.durationMs} ms
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <AiInsightPanel
            kind="har"
            targetName={targetName}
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
