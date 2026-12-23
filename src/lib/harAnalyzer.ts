import type { HarAnalysisResult, HarEntrySummary } from './types';

const SENSITIVE_HEADERS = new Set(['authorization', 'cookie', 'set-cookie', 'x-api-key', 'proxy-authorization']);

function extractGraphqlOperation(postText?: string): string | null {
  if (!postText) return null;
  try {
    const parsed = JSON.parse(postText) as { operationName?: unknown; query?: unknown };
    if (typeof parsed.operationName === 'string' && parsed.operationName) {
      return parsed.operationName;
    }
    if (typeof parsed.query === 'string') {
      const m = parsed.query.match(/\b(query|mutation|subscription)\s+([A-Za-z_][A-Za-z0-9_]*)/);
      if (m) return `${m[1]} ${m[2]}`;
    }
  } catch {
    return null;
  }
  return null;
}

function extractJsonKeys(text?: string): string[] {
  if (!text || text.length > 200_000) return [];
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.keys(parsed as Record<string, unknown>).slice(0, 12);
    }
    if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'object' && parsed[0] !== null) {
      return Object.keys(parsed[0] as Record<string, unknown>).slice(0, 12);
    }
  } catch {
    return [];
  }
  return [];
}

export function analyzeHar(rawJson: string): HarAnalysisResult {
  const doc = JSON.parse(rawJson) as {
    log?: {
      entries?: Array<{
        startedDateTime?: string;
        time?: number;
        request?: {
          method?: string;
          url?: string;
          headers?: Array<{ name?: string; value?: string }>;
          postData?: { text?: string };
        };
        response?: {
          status?: number;
          bodySize?: number;
          content?: { size?: number; mimeType?: string; text?: string };
        };
        timings?: Record<string, number>;
      }>;
    };
  };

  const rawEntries = doc?.log?.entries;
  if (!Array.isArray(rawEntries)) {
    throw new Error('Invalid HAR document: expected top-level { "log": { "entries": [...] } }.');
  }

  let minStart = Number.POSITIVE_INFINITY;
  let maxEnd = 0;

  const parsedStarts = rawEntries.map((e) => {
    const ts = e.startedDateTime ? Date.parse(e.startedDateTime) : NaN;
    const dur = Math.max(0, Number(e.time ?? 0));
    if (Number.isFinite(ts)) {
      minStart = Math.min(minStart, ts);
      maxEnd = Math.max(maxEnd, ts + dur);
    }
    return { ts, dur };
  });

  if (!Number.isFinite(minStart)) minStart = 0;

  const originMap = new Map<string, { requests: number; bytes: number }>();
  const statusMap = new Map<string, number>();
  let totalBytes = 0;
  let graphqlCount = 0;
  let authHeaderCount = 0;

  const entries: HarEntrySummary[] = rawEntries.slice(0, 200).map((e, index) => {
    const rawUrl = e.request?.url ?? '';
    let origin = 'unknown';
    let pathname = rawUrl;
    try {
      const u = new URL(rawUrl);
      origin = u.origin;
      pathname = u.pathname + (u.search ? `?${u.search.slice(1, 48)}` : '');
    } catch {
      // Keep fallback
    }

    const status = Number(e.response?.status ?? 0);
    const group = status >= 100 && status < 600 ? `${Math.floor(status / 100)}xx` : 'Other';
    statusMap.set(group, (statusMap.get(group) ?? 0) + 1);

    const size = Math.max(0, Number(e.response?.content?.size ?? e.response?.bodySize ?? 0));
    totalBytes += size;

    const origStats = originMap.get(origin) ?? { requests: 0, bytes: 0 };
    originMap.set(origin, { requests: origStats.requests + 1, bytes: origStats.bytes + size });

    const headers = Array.isArray(e.request?.headers) ? e.request.headers : [];
    const hasAuth = headers.some((h) => SENSITIVE_HEADERS.has((h.name ?? '').toLowerCase()));
    if (hasAuth) authHeaderCount += 1;

    const graphqlOperation = extractGraphqlOperation(e.request?.postData?.text);
    if (graphqlOperation) graphqlCount += 1;

    const t = e.timings ?? {};
    const { ts, dur } = parsedStarts[index];
    const offsetMs = Number.isFinite(ts) && minStart > 0 ? Math.max(0, ts - minStart) : 0;

    return {
      index: index + 1,
      method: (e.request?.method ?? 'GET').toUpperCase(),
      url: rawUrl,
      origin,
      pathname,
      status,
      mimeType: e.response?.content?.mimeType ?? 'unknown',
      size,
      durationMs: Math.round(dur),
      offsetMs: Math.round(offsetMs),
      timings: {
        dns: Math.max(0, Math.round(Number(t.dns ?? 0))),
        connect: Math.max(0, Math.round(Number(t.connect ?? 0))),
        ssl: Math.max(0, Math.round(Number(t.ssl ?? 0))),
        send: Math.max(0, Math.round(Number(t.send ?? 0))),
        wait: Math.max(0, Math.round(Number(t.wait ?? 0))),
        receive: Math.max(0, Math.round(Number(t.receive ?? 0))),
      },
      graphqlOperation,
      redactedAuthHeader: hasAuth,
      responseKeys: extractJsonKeys(e.response?.content?.text),
    };
  });

  return {
    entryCount: rawEntries.length,
    totalBytes,
    totalDurationMs: Math.round(Math.max(maxEnd - minStart, 0)),
    statusCounts: Array.from(statusMap.entries())
      .map(([group, count]) => ({ group, count }))
      .sort((a, b) => a.group.localeCompare(b.group)),
    origins: Array.from(originMap.entries())
      .map(([origin, stats]) => ({ origin, ...stats }))
      .sort((a, b) => b.requests - a.requests),
    graphqlCount,
    authHeaderCount,
    entries,
    limitations: [
      'Sensitive request headers (Authorization, Cookie, X-Api-Key) are flagged and never displayed.',
      'Large response bodies (>200 KB) skip JSON key preview extraction.',
    ],
  };
}
