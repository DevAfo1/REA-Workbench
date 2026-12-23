import { useState } from 'react';
import { Database, Download, Trash2, Search } from 'lucide-react';
import { buildMarkdownReport } from '../lib/evidenceStore';
import type { EvidenceKind, EvidenceRecord } from '../lib/types';
import { CopyButton } from './CopyButton';

interface EvidenceLedgerViewProps {
  records: EvidenceRecord[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function EvidenceLedgerView({ records, onDelete, onClearAll }: EvidenceLedgerViewProps) {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | EvidenceKind>('all');
  const [selectedId, setSelectedId] = useState<string | null>(records[0]?.id ?? null);

  const filtered = records.filter((r) => {
    const matchesKind = kindFilter === 'all' || r.kind === kindFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.title.toLowerCase().includes(q) ||
      r.targetName.toLowerCase().includes(q) ||
      r.summaryLine.toLowerCase().includes(q);
    return matchesKind && matchesSearch;
  });

  const active = filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null;

  const exportAll = () => {
    const blob = new Blob([JSON.stringify(records, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rea-evidence-ledger-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Evidence Ledger</h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {records.length} saved snapshot(s) persisted locally in browser storage · Export JSON or Markdown reports anytime
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportAll}
              disabled={records.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Ledger JSON</span>
            </button>
            {records.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/30 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-slate-100 dark:bg-slate-800">
            {(['all', 'javascript', 'binary', 'evm', 'har', 'dependencies'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`rounded px-2.5 py-1 text-xs font-medium capitalize cursor-pointer ${
                  kindFilter === k ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search evidence..."
              aria-label="Search evidence records"
              className="w-full sm:w-56 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {records.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
          <Database className="h-8 w-8 mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
            Your Evidence Ledger is empty
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Run any analyzer (JS/Electron, Binary/WASM, EVM, HAR, or Dependency Audit) and snapshots appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="p-5 text-xs text-slate-500">No evidence records match your filter.</p>
            ) : (
              filtered.map((rec) => (
                <div
                  key={rec.id}
                  className={`flex items-start justify-between gap-3 p-4 transition-colors ${
                    active?.id === rec.id
                      ? 'bg-[#1D4ED8]/5 dark:bg-[#3B82F6]/10'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(rec.id)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {rec.kind} · {new Date(rec.createdAt).toLocaleTimeString()}
                      {rec.aiExplanation ? ' · AI notes' : ''}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {rec.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 truncate">
                      {rec.summaryLine}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(rec.id)}
                    aria-label={`Delete ${rec.title}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            {active ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-mono text-slate-400">{active.id}</p>
                    <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">{active.title}</h2>
                    <p className="mt-0.5 text-xs text-slate-500">{active.summaryLine}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <CopyButton text={buildMarkdownReport(active)} label="Copy Markdown" />
                    <CopyButton text={JSON.stringify(active.payload, null, 2)} label="Copy JSON" />
                  </div>
                </div>

                {active.aiExplanation && (
                  <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      AI Summary ({active.aiExplanation.model})
                    </p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                      {active.aiExplanation.summary}
                    </p>
                  </div>
                )}

                <pre className="max-h-96 overflow-auto rounded-md border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-[11px] font-mono text-slate-700 dark:text-slate-300">
                  {JSON.stringify(active.payload, null, 2)}
                </pre>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Select an evidence record to inspect its JSON snapshot.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
