import { useState } from 'react';
import { Cpu, Play, Globe, Loader2, AlertTriangle } from 'lucide-react';
import { analyzeEvmHex } from '../lib/evmAnalyzer';
import { SAMPLE_EVM_BYTECODE } from '../lib/samples';
import { createEvidenceId } from '../lib/evidenceStore';
import type { AiExplanation, EvidenceRecord, EvmAnalysisResult } from '../lib/types';
import { AiInsightPanel } from './AiInsightPanel';
import { CopyButton } from './CopyButton';

interface EvmAnalyzerViewProps {
  geminiConfigured: boolean;
  onSaveEvidence: (record: EvidenceRecord) => void;
  onUpdateEvidenceAi: (id: string, explanation: AiExplanation) => void;
}

export function EvmAnalyzerView({
  geminiConfigured,
  onSaveEvidence,
  onUpdateEvidenceAi,
}: EvmAnalyzerViewProps) {
  const [hexInput, setHexInput] = useState('');
  const [mode, setMode] = useState<'auto' | 'bytecode' | 'calldata'>('auto');
  const [result, setResult] = useState<EvmAnalysisResult | null>(null);
  const [evidenceId, setEvidenceId] = useState<string | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiExplanation | undefined>();
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupStatus, setLookupStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runDecode = (raw: string, selectedMode = mode) => {
    setError(null);
    setLookupStatus(null);
    try {
      const analysis = analyzeEvmHex(raw, selectedMode);
      if (analysis.kind === 'empty') {
        setError('Paste EVM hex bytecode or calldata, or load the ERC-20 sample.');
        return;
      }
      setResult(analysis);
      setAiExplanation(undefined);
      const id = createEvidenceId('evm');
      setEvidenceId(id);
      onSaveEvidence({
        id,
        kind: 'evm',
        title: `EVM ${analysis.kind === 'calldata' ? 'Calldata' : 'Bytecode'} (${analysis.byteLength} B)`,
        targetName: `evm-${analysis.byteLength}b.hex`,
        createdAt: new Date().toISOString(),
        summaryLine: `${analysis.selectors.length} selectors · ${analysis.metadata.solcVersion ? `solc ${analysis.metadata.solcVersion}` : 'no solc tag'}`,
        payload: analysis,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse EVM hex input.');
    }
  };

  const resolveSelectors = async () => {
    if (!result || result.selectors.length === 0) return;
    setLookupLoading(true);
    setLookupStatus(null);
    setError(null);
    try {
      const response = await fetch('/api/evm/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selectors: result.selectors.map((s) => s.selector) }),
      });
      const text = await response.text();
      let data: Record<string, unknown> = {};
      try {
        data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        data = { error: `OpenChain proxy returned HTTP ${response.status}.` };
      }
      if (!response.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : `HTTP ${response.status}`);
      }
      const resolved = (data.resolved ?? {}) as Record<string, string[]>;
      const updated: EvmAnalysisResult = {
        ...result,
        selectors: result.selectors.map((sel) => ({
          ...sel,
          signatures: resolved[sel.selector.toLowerCase()] ?? [],
        })),
      };
      setResult(updated);
      const matched = updated.selectors.filter((s) => s.signatures.length > 0).length;
      setLookupStatus(`Resolved ${matched} of ${updated.selectors.length} selector(s) via OpenChain Signature Database (free, keyless).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OpenChain signature lookup failed.');
    } finally {
      setLookupLoading(false);
    }
  };

  const loadSample = () => {
    setHexInput(SAMPLE_EVM_BYTECODE);
    setMode('bytecode');
    runDecode(SAMPLE_EVM_BYTECODE, 'bytecode');
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              EVM Bytecode &amp; Selector Decoder
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Extracts PUSH4 selectors and Solidity CBOR metadata locally · Resolves signatures via OpenChain API (free, no key)
            </p>
          </div>
          <button
            type="button"
            onClick={loadSample}
            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Load ERC-20 Sample
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-md bg-slate-100 dark:bg-slate-800" role="group" aria-label="Decode mode">
            {(['auto', 'bytecode', 'calldata'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded px-3 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                  mode === m
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => runDecode(hexInput)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Decode Hex</span>
          </button>
        </div>

        <label htmlFor="evm-hex-input" className="sr-only">
          EVM hex bytecode or calldata
        </label>
        <textarea
          id="evm-hex-input"
          value={hexInput}
          onChange={(e) => setHexInput(e.target.value)}
          placeholder="0x6080604052..."
          spellCheck={false}
          className="mt-3 h-36 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none break-all"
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
          <Cpu className="h-8 w-8 mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
            No EVM bytecode decoded yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Load the ERC-20 sample to inspect PUSH4 dispatcher selectors, Solidity metadata, and live OpenChain lookup.
          </p>
        </div>
      )}

      {result && (
        <>
          <section className="grid grid-cols-2 sm:grid-cols-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="p-4">
              <p className="text-[11px] text-slate-500">Byte Length</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                {result.byteLength.toLocaleString()}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-500">4-Byte Selectors</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                {result.selectors.length}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-500">Metadata Protocol</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white truncate">
                {result.metadata.protocol ?? 'None detected'}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] text-slate-500">Compiler Version</p>
              <p className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {result.metadata.solcVersion ?? 'Unknown'}
              </p>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Extracted Function Selectors
                </h2>
                {lookupStatus && (
                  <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400">{lookupStatus}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resolveSelectors}
                  disabled={lookupLoading || result.selectors.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lookupLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
                  <span>Resolve via OpenChain</span>
                </button>
                <CopyButton text={JSON.stringify(result, null, 2)} label="Copy JSON" />
              </div>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Selector</th>
                    <th className="py-2 pr-4 font-medium">Offset</th>
                    <th className="py-2 font-medium">Candidate Solidity Signature(s)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {result.selectors.map((sel) => (
                    <tr key={sel.selector}>
                      <td className="py-2.5 pr-4 font-mono text-slate-900 dark:text-slate-100">{sel.selector}</td>
                      <td className="py-2.5 pr-4 font-mono text-slate-500 tabular-nums">
                        0x{sel.offset.toString(16).padStart(4, '0')}
                      </td>
                      <td className="py-2.5 font-mono text-slate-700 dark:text-slate-300">
                        {sel.signatures.length > 0 ? sel.signatures.join(' · ') : 'Click "Resolve via OpenChain"'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {result.opcodes.length > 0 && (
            <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Opcode Frequency</h2>
                {result.dangerousOpcodes.length > 0 && (
                  <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    Sensitive opcodes present: {result.dangerousOpcodes.join(', ')}
                  </span>
                )}
              </div>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 text-xs">
                {result.opcodes.map((op) => (
                  <div
                    key={op.name}
                    className="flex items-center justify-between rounded border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5"
                  >
                    <span className="font-mono text-slate-800 dark:text-slate-200">{op.name}</span>
                    <span className="font-mono text-slate-500 tabular-nums">{op.count}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <AiInsightPanel
            kind="evm"
            targetName={`evm-${result.byteLength}b.hex`}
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
