import { useState } from 'react';
import { Sparkles, AlertTriangle, Loader2, Terminal } from 'lucide-react';
import type { AiExplanation, EvidenceKind } from '../lib/types';
import { CopyButton } from './CopyButton';

interface AiInsightPanelProps {
  kind: EvidenceKind;
  targetName: string;
  evidencePayload: unknown;
  existingExplanation?: AiExplanation;
  geminiConfigured: boolean;
  onExplanationReady: (explanation: AiExplanation) => void;
}

export function AiInsightPanel({
  kind,
  targetName,
  evidencePayload,
  existingExplanation,
  geminiConfigured,
  onExplanationReady,
}: AiInsightPanelProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          targetName,
          evidenceJson: JSON.stringify(evidencePayload),
          question: question.trim() || undefined,
        }),
      });
      const text = await response.text();
      let data: Record<string, unknown> = {};
      try {
        data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        data = { error: `Server returned unexpected response (HTTP ${response.status}).` };
      }
      if (!response.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : `Request failed with HTTP ${response.status}`);
      }
      onExplanationReady(data as unknown as AiExplanation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate explanation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="AI evidence synthesis"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            AI Evidence Synthesis
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Gemini free tier (<span className="font-mono">gemini-helium</span>) · Grounded strictly in extracted evidence · Stateless request
          </p>
        </div>
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Analyzing...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{existingExplanation ? 'Re-run Explanation' : 'Explain with Gemini'}</span>
            </>
          )}
        </button>
      </div>

      <div className="mt-3">
        <label htmlFor={`ai-q-${kind}`} className="sr-only">
          Optional analyst question
        </label>
        <input
          id={`ai-q-${kind}`}
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Optional question (e.g., Trace IPC attack surface or explain dispatcher behavior)"
          className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
        />
      </div>

      {!geminiConfigured && !existingExplanation && !error && (
        <p className="mt-3 text-xs text-amber-700 dark:text-amber-400">
          Server-side Gemini key is not detected yet. Static analysis and keyless APIs remain fully available.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-800 dark:text-red-300"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {existingExplanation && (
        <div className="mt-5 space-y-4 border-t border-slate-100 dark:border-slate-800 pt-4 text-sm">
          <div>
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Summary</h4>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              {existingExplanation.summary}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Confirmed Findings
              </h4>
              <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 list-disc pl-4">
                {existingExplanation.keyFindings.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Unknowns & Limits
              </h4>
              <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 list-disc pl-4">
                {existingExplanation.unknownsAndLimits.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {existingExplanation.architectureNotes.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Architecture Notes
              </h4>
              <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 list-disc pl-4">
                {existingExplanation.architectureNotes.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {existingExplanation.nextCliCommands.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Next Local REA CLI Commands
              </h4>
              <div className="mt-2 space-y-2">
                {existingExplanation.nextCliCommands.map((cmd, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Terminal className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <code className="text-xs text-slate-800 dark:text-slate-200 truncate">
                        {cmd}
                      </code>
                    </div>
                    <CopyButton text={cmd} label="Copy" />
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-400 tabular-nums">
            Model: {existingExplanation.model} · Generated {new Date(existingExplanation.generatedAt).toLocaleString()}
          </p>
        </div>
      )}
    </section>
  );
}
