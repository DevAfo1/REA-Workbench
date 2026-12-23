import type { EvidenceRecord } from './types';

const STORAGE_KEY = 'rea_workbench_evidence_v1';

export function loadEvidenceRecords(): EvidenceRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as EvidenceRecord[];
  } catch {
    return [];
  }
}

export function saveEvidenceRecords(records: EvidenceRecord[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 50)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function createEvidenceId(kind: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `ev_${kind}_${Date.now().toString(36)}_${rand}`;
}

export function buildMarkdownReport(record: EvidenceRecord): string {
  const lines: string[] = [
    `# REA Workbench Evidence Report: ${record.title}`,
    '',
    `- **ID:** \`${record.id}\``,
    `- **Kind:** ${record.kind}`,
    `- **Target:** \`${record.targetName}\``,
    `- **Timestamp:** ${record.createdAt}`,
    `- **Summary:** ${record.summaryLine}`,
    '',
  ];

  if (record.aiExplanation) {
    lines.push('## AI Explanation (Gemini Free Tier)');
    lines.push('');
    lines.push(record.aiExplanation.summary);
    lines.push('');
    if (record.aiExplanation.keyFindings.length > 0) {
      lines.push('### Key Findings');
      for (const f of record.aiExplanation.keyFindings) lines.push(`- ${f}`);
      lines.push('');
    }
    if (record.aiExplanation.unknownsAndLimits.length > 0) {
      lines.push('### Unknowns & Limits');
      for (const u of record.aiExplanation.unknownsAndLimits) lines.push(`- ${u}`);
      lines.push('');
    }
  }

  lines.push('## Structured Evidence JSON');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(record.payload, null, 2).slice(0, 12000));
  lines.push('```');
  return lines.join('\n');
}
