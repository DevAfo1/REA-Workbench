import { useRef, useState } from 'react';
import { Upload, Binary as BinaryIcon, Search } from 'lucide-react';
import { analyzeBinary } from '../lib/binaryAnalyzer';
import { buildSampleElf64Bytes, buildSampleWasmBytes } from '../lib/samples';
import { createEvidenceId } from '../lib/evidenceStore';
import type { AiExplanation, BinaryAnalysisResult, EvidenceRecord } from '../lib/types';
import { AiInsightPanel } from './AiInsightPanel';
import { CopyButton } from './CopyButton';

interface BinaryAnalyzerViewProps {
  geminiConfigured: boolean;
  onSaveEvidence: (record: EvidenceRecord) => void;
  onUpdateEvidenceAi: (id: string, explanation: AiExplanation) => void;
}

export function BinaryAnalyzerView({
  geminiConfigured,
  onSaveEvidence,
  onUpdateEvidenceAi,
}: BinaryAnalyzerViewProps) {
  const [result, setResult] = useState<BinaryAnalysisResult | null>(null);
  const [evidenceId, setEvidenceId] = useState<string | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiExplanation | undefined>();
  const [stringFilter, setStringFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const inspectBytes = (bytes: Uint8Array, name: string) => {
    setError(null);
    const analysis = analyzeBinary(bytes, name);
    setResult(analysis);
    setAiExplanation(undefined);
    setStringFilter('');
    const id = createEvidenceId('binary');
    setEvidenceId(id);
    onSaveEvidence({
      id,
      kind: 'binary',
      title: `Binary: ${name}`,
      targetName: name,
      createdAt: new Date().toISOString(),
      summaryLine: `${analysis.format} · ${analysis.size.toLocaleString()} bytes · entropy ${analysis.entropyOverall}/8`,
      payload: analysis,
    });
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10_000_000) {
      setError('File exceeds 10 MB browser inspection cap. Use local `npx rea-agents` with Ghidra/WABT for large artifacts.');
      return;
    }
    const buffer = await file.arrayBuffer();
    inspectBytes(new Uint8Array(buffer), file.name);
  };

  const filteredStrings = result
    ? result.strings.filter((s) =>
        stringFilter.trim() ? s.value.toLowerCase().includes(stringFilter.toLowerCase()) : true,
      )
    : [];

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Binary &amp; WASM Inspector
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Client-side parser for ELF, PE/COFF, Mach-O, WebAssembly, SQLite 3, ZIP/APK · Files never leave your browser unless sent to Gemini
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => inspectBytes(buildSampleWasmBytes(), 'rea_demo.wasm')}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sample WASM
            </button>
            <button
              type="button"
              onClick={() => inspectBytes(buildSampleElf64Bytes(), 'rea_demo_x64.elf')}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sample ELF64
            </button>
            <input
              ref={fileRef}
              type="file"
              onChange={handleUpload}
              className="hidden"
              aria-label="Upload binary artifact"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] px-3.5 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload</span>
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-xs text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
      </section>

      {!result && (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
          <BinaryIcon className="h-8 w-8 mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
            Drop or select a binary artifact to inspect
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try the built-in WASM module or ELF64 x86_64 sample above for instant header, export, and entropy inspection.
          </p>
        </div>
      )}

      {result && (
        <>
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {result.fileName} · {result.size.toLocaleString()} bytes
                </p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">
                  {result.format}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{result.formatDetail}</p>
              </div>
              <CopyButton text={JSON.stringify(result, null, 2)} label="Copy JSON" />
            </div>

            {result.fields.length > 0 && (
              <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-4 border-t border-slate-100 dark:border-slate-800 pt-4">
                {result.fields.map((f) => (
                  <div key={f.label} className="min-w-[110px]">
                    <dt className="text-[11px] text-slate-500 dark:text-slate-400">{f.label}</dt>
                    <dd className="mt-0.5 text-xs font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {f.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {/* Entropy Profile */}
            <div className="mt-6 border-t border-slate-100 dark:border-slate-800 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Shannon Entropy Profile
                </span>
                <span className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                  {result.entropyOverall} / 8.000 bits · {result.entropyAssessment}
                </span>
              </div>
              <div className="mt-3 flex items-end gap-1.5 h-20 rounded-md bg-slate-50 dark:bg-slate-950 p-2 border border-slate-100 dark:border-slate-800" aria-label="Entropy distribution by file offset">
                {result.entropyBuckets.map((b, idx) => {
                  const pct = Math.max(8, Math.round((b.entropy / 8) * 100));
                  const barColor =
                    b.entropy >= 7
                      ? 'bg-amber-500'
                      : b.entropy >= 4.5
                        ? 'bg-[#1D4ED8] dark:bg-[#3B82F6]'
                        : 'bg-slate-400 dark:bg-slate-600';
                  return (
                    <div
                      key={idx}
                      title={`0x${b.startOffset.toString(16)}–0x${b.endOffset.toString(16)}: ${b.entropy} bits`}
                      className="flex-1 h-full flex items-end"
                    >
                      <div className={`w-full rounded-t ${barColor}`} style={{ height: `${pct}%` }} />
                    </div>
                  );
                })}
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-slate-400 tabular-nums">
                <span>0x0000</span>
                <span>{result.entropyBuckets.length} bucket(s) · scale 0–8 bits</span>
                <span>0x{result.size.toString(16).padStart(4, '0')}</span>
              </div>
            </div>
          </section>

          {/* WASM Sections / Imports / Exports */}
          {(result.sections.length > 0 || result.wasmExports.length > 0 || result.wasmImports.length > 0) && (
            <section className="grid gap-4 lg:grid-cols-2">
              {result.sections.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Sections</h3>
                  <table className="mt-3 w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 pr-3 font-medium">Name</th>
                        <th className="py-2 pr-3 font-medium">Detail</th>
                        <th className="py-2 font-medium text-right">Bytes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {result.sections.map((sec, idx) => (
                        <tr key={idx}>
                          <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100">{sec.name}</td>
                          <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{sec.detail}</td>
                          <td className="py-2 font-mono text-right text-slate-500 tabular-nums">{sec.size}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {(result.wasmExports.length > 0 || result.wasmImports.length > 0) && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  {result.wasmExports.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">WASM Exports</h3>
                      <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {result.wasmExports.map((ex, idx) => (
                          <div key={idx} className="flex items-center justify-between py-1.5">
                            <span className="font-mono text-slate-900 dark:text-slate-100">{ex.name}</span>
                            <span className="font-mono text-slate-500 tabular-nums">{ex.kind} #{ex.index}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {result.wasmImports.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">WASM Imports</h3>
                      <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {result.wasmImports.map((im, idx) => (
                          <div key={idx} className="flex items-center justify-between py-1.5">
                            <span className="font-mono text-slate-900 dark:text-slate-100">{im.module}.{im.field}</span>
                            <span className="font-mono text-slate-500">{im.kind}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Strings & Hex Dump */}
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Printable Strings ({filteredStrings.length})
                </h3>
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={stringFilter}
                    onChange={(e) => setStringFilter(e.target.value)}
                    placeholder="Filter strings"
                    aria-label="Filter extracted strings"
                    className="w-40 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-2.5 py-1 text-xs text-slate-900 dark:text-slate-100 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>
              <div className="mt-3 max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs">
                {filteredStrings.length === 0 ? (
                  <p className="py-4 text-slate-500 font-sans">No matching printable ASCII strings.</p>
                ) : (
                  filteredStrings.map((s, idx) => (
                    <div key={idx} className="flex items-baseline gap-3 py-1.5">
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        0x{s.offset.toString(16).padStart(4, '0')}
                      </span>
                      <span className="text-slate-800 dark:text-slate-200 break-all">{s.value}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Hex Preview (first 256 bytes)
              </h3>
              <div className="mt-3 max-h-64 overflow-auto rounded-md border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-[11px] leading-relaxed">
                {result.hexPreview.map((row) => (
                  <div key={row.offset} className="whitespace-pre text-slate-700 dark:text-slate-300 tabular-nums">
                    <span className="text-slate-400">{row.offset}</span>  {row.hex}  <span className="text-slate-500">{row.ascii}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {result.limitations.length > 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Scope notes: {result.limitations.join(' ')}
            </p>
          )}

          <AiInsightPanel
            kind="binary"
            targetName={result.fileName}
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
