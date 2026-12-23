import { useRef, useState } from 'react';
import { PackageSearch, Play, Upload, Loader2, ExternalLink, AlertTriangle } from 'lucide-react';
import { SAMPLE_PACKAGE_JSON } from '../lib/samples';
import { createEvidenceId } from '../lib/evidenceStore';
import type { AiExplanation, DependencyAuditResponse, EvidenceRecord } from '../lib/types';
import { AiInsightPanel } from './AiInsightPanel';
import { CopyButton } from './CopyButton';

interface DependencyAuditViewProps {
  geminiConfigured: boolean;
  onSaveEvidence: (record: EvidenceRecord) => void;
  onUpdateEvidenceAi: (id: string, explanation: AiExplanation) => void;
}

export function DependencyAuditView({
  geminiConfigured,
  onSaveEvidence,
  onUpdateEvidenceAi,
}: DependencyAuditViewProps) {
  const [pkgText, setPkgText] = useState(SAMPLE_PACKAGE_JSON);
  const [filter, setFilter] = useState<'all' | 'vulnerable'>('all');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DependencyAuditResponse | null>(null);
  const [evidenceId, setEvidenceId] = useState<string | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiExplanation | undefined>();
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const runAudit = async (raw = pkgText) => {
    setError(null);
    if (!raw.trim()) {
      setError('Paste package.json content first.');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/deps/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageJson: raw }),
      });
      const text = await response.text();
      let data: Record<string, unknown> = {};
      try {
        data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        data = { error: `Audit endpoint returned HTTP ${response.status}.` };
      }
      if (!response.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : `HTTP ${response.status}`);
      }
      const audit = data as unknown as DependencyAuditResponse;
      setResult(audit);
      setAiExplanation(undefined);
      const id = createEvidenceId('dependencies');
      setEvidenceId(id);
      onSaveEvidence({
        id,
        kind: 'dependencies',
        title: `CVE Audit (${audit.packageCount} pkgs)`,
        targetName: 'package.json',
        createdAt: new Date().toISOString(),
        summaryLine: `${audit.packageCount} scanned · ${audit.vulnerablePackages} vulnerable · ${audit.totalVulnerabilities} advisories`,
        payload: audit,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dependency audit failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setPkgText(text);
    void runAudit(text);
  };

  const visibleItems = result
    ? result.items.filter((item) => (filter === 'vulnerable' ? item.vulnerabilities.length > 0 : true))
    : [];

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Dependency &amp; CVE Audit
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Live keyless scans via <span className="font-mono">api.osv.dev</span> &amp; <span className="font-mono">registry.npmjs.org</span> · Zero API keys required
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".json"
              onChange={handleUpload}
              className="hidden"
              aria-label="Upload package.json"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload JSON</span>
            </button>
            <button
              type="button"
              onClick={() => void runAudit()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 px-4 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              <span>{loading ? 'Scanning OSV.dev...' : 'Run Live Audit'}</span>
            </button>
          </div>
        </div>

        <label htmlFor="pkg-json-input" className="sr-only">
          package.json contents
        </label>
        <textarea
          id="pkg-json-input"
          value={pkgText}
          onChange={(e) => setPkgText(e.target.value)}
          spellCheck={false}
          className="mt-3 h-40 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-800 dark:text-slate-200 focus:border-[#1D4ED8] focus:outline-none"
        />

        {error && (
          <div role="alert" className="mt-3 flex items-center gap-2 text-xs text-red-700 dark:text-red-400">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {!result && !loading && (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
          <PackageSearch className="h-8 w-8 mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
            Ready to scan dependencies
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Click &quot;Run Live Audit&quot; to query OSV.dev advisories and npm Registry metadata for the pre-loaded sample manifest.
          </p>
        </div>
      )}

      {result && (
        <>
          <section className="grid grid-cols-2 sm:grid-cols-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="p-4">
              <p className="text-[11px] text-slate-500">Packages Scanned</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{result.packageCount}</p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-500">Vulnerable Packages</p>
              <p className={`mt-1 text-lg font-semibold tabular-nums ${result.vulnerablePackages > 0 ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {result.vulnerablePackages}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-500">Total Advisories</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{result.totalVulnerabilities}</p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-500">Sources</p>
              <p className="mt-1 text-xs font-medium text-slate-800 dark:text-slate-200">{result.sources.join(' · ')}</p>
            </div>
          </section>

          {result.warnings.length > 0 && (
            <div className="rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
              {result.warnings.join(' · ')}
            </div>
          )}

          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
              <div className="flex items-center gap-1 p-1 rounded-md bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className={`rounded px-3 py-1 text-xs font-medium cursor-pointer ${
                    filter === 'all' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  All ({result.items.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('vulnerable')}
                  className={`rounded px-3 py-1 text-xs font-medium cursor-pointer ${
                    filter === 'vulnerable' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Vulnerable ({result.vulnerablePackages})
                </button>
              </div>
              <CopyButton text={JSON.stringify(result, null, 2)} label="Copy JSON" />
            </div>

            <div className="overflow-x-auto p-4">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Package</th>
                    <th className="py-2 pr-4 font-medium">Declared</th>
                    <th className="py-2 pr-4 font-medium">Latest npm</th>
                    <th className="py-2 pr-4 font-medium">License</th>
                    <th className="py-2 font-medium">OSV Advisories</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleItems.map((item) => (
                    <tr key={`${item.section}:${item.name}`}>
                      <td className="py-3 pr-4 align-top">
                        <div className="font-mono font-medium text-slate-900 dark:text-white">{item.name}</div>
                        <div className="text-[11px] text-slate-500">{item.section}</div>
                      </td>
                      <td className="py-3 pr-4 align-top font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {item.declaredVersion}
                      </td>
                      <td className="py-3 pr-4 align-top font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {item.latestVersion ?? '—'}
                      </td>
                      <td className="py-3 pr-4 align-top text-slate-600 dark:text-slate-400">
                        {item.license ?? '—'}
                      </td>
                      <td className="py-3 align-top">
                        {item.vulnerabilities.length === 0 ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">No advisories found</span>
                        ) : (
                          <div className="space-y-1.5">
                            {item.vulnerabilities.map((v) => (
                              <div key={v.id} className="leading-snug">
                                <a
                                  href={v.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-mono font-medium text-red-700 dark:text-red-400 hover:underline"
                                >
                                  <span>{v.id}</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                                {v.fixedIn && (
                                  <span className="ml-2 text-[11px] text-slate-500">fixed in {v.fixedIn}</span>
                                )}
                                <p className="text-[11px] text-slate-600 dark:text-slate-400">{v.summary}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <AiInsightPanel
            kind="dependencies"
            targetName="package.json"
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
