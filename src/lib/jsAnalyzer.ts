import { parse } from '@babel/parser';
import type {
  JsAnalysisResult,
  JsEndpointEntry,
  JsFindingEntry,
  JsImportEntry,
  JsIpcEntry,
  JsSymbolEntry,
} from './types';

const SECRET_PATTERNS: Array<{ name: string; regex: RegExp; severity: 'warning' | 'high' }> = [
  { name: 'AWS Access Key ID', regex: /\bAKIA[0-9A-Z]{16}\b/g, severity: 'high' },
  { name: 'OpenAI-style Secret Key', regex: /\bsk-[A-Za-z0-9_-]{20,}\b/g, severity: 'high' },
  { name: 'GitHub Token', regex: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g, severity: 'high' },
  { name: 'Slack Token', regex: /\bxox[baprs]-[A-Za-z0-9-]{16,}\b/g, severity: 'high' },
  { name: 'Private Key Header', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g, severity: 'high' },
];

const DANGEROUS_SINKS = new Map<string, { severity: 'warning' | 'high'; message: string }>([
  ['eval', { severity: 'high', message: 'Dynamic code execution via eval()' }],
  ['Function', { severity: 'warning', message: 'Dynamic code construction via Function()' }],
  ['exec', { severity: 'warning', message: 'Potential shell execution call (.exec / exec)' }],
  ['execSync', { severity: 'high', message: 'Synchronous shell command execution (execSync)' }],
  ['spawn', { severity: 'warning', message: 'Subprocess creation via spawn()' }],
  ['spawnSync', { severity: 'warning', message: 'Synchronous subprocess creation (spawnSync)' }],
]);

function maskValue(value: string): string {
  if (value.length <= 8) return '***';
  return `${value.slice(0, 4)}...${value.slice(-3)} (${value.length} chars)`;
}

function getMemberChain(node: Record<string, unknown> | null | undefined): string {
  if (!node || typeof node !== 'object') return '';
  if (node.type === 'Identifier' && typeof node.name === 'string') return node.name;
  if (node.type === 'StringLiteral' && typeof node.value === 'string') return node.value;
  if (node.type === 'MemberExpression') {
    const obj = getMemberChain(node.object as Record<string, unknown>);
    const prop = node.computed
      ? getMemberChain(node.property as Record<string, unknown>)
      : getMemberChain(node.property as Record<string, unknown>);
    if (obj && prop) return `${obj}.${prop}`;
    return obj || prop;
  }
  return '';
}

function firstStringArg(args: unknown): string | null {
  if (!Array.isArray(args) || args.length === 0) return null;
  const first = args[0] as Record<string, unknown> | null;
  if (!first) return null;
  if (first.type === 'StringLiteral' && typeof first.value === 'string') return first.value;
  if (
    first.type === 'TemplateLiteral' &&
    Array.isArray(first.quasis) &&
    first.quasis.length === 1
  ) {
    const quasi = first.quasis[0] as Record<string, unknown>;
    const cooked = (quasi?.value as Record<string, unknown> | undefined)?.cooked;
    if (typeof cooked === 'string') return cooked;
  }
  return null;
}

function getLine(node: Record<string, unknown>): number {
  const loc = node.loc as { start?: { line?: number } } | undefined;
  return loc?.start?.line ?? 1;
}

function classifyUrl(raw: string): JsEndpointEntry['kind'] | null {
  if (/^wss?:\/\/[^\s"'`]+$/i.test(raw)) return 'websocket';
  if (/^https?:\/\/[^\s"'`]+$/i.test(raw)) return 'url';
  if (/^\/api\/[A-Za-z0-9_./:{}-]+$/.test(raw)) return 'api-path';
  return null;
}

export function analyzeJavaScript(source: string, fileName = 'bundle.js'): JsAnalysisResult {
  const imports: JsImportEntry[] = [];
  const ipc: JsIpcEntry[] = [];
  const endpoints: JsEndpointEntry[] = [];
  const symbols: JsSymbolEntry[] = [];
  const storageKeys: Array<{ key: string; api: string; line: number }> = [];
  const findings: JsFindingEntry[] = [];
  const parseWarnings: string[] = [];

  const seenEndpoints = new Set<string>();
  const seenIpc = new Set<string>();

  const lines = source.split(/\r?\n/);
  const isTs = /\.(ts|tsx|mts|cts)$/i.test(fileName);
  const isJsx = /\.(jsx|tsx)$/i.test(fileName) || /<[A-Za-z][A-Za-z0-9]*[\s/>]/.test(source.slice(0, 4000));

  let astNodes = 0;
  let functions = 0;
  let parseErrors = 0;

  // Source map directive scan
  const mapMatch = source.match(/\/\/[#@]\s*sourceMappingURL=([^\s]+)/);
  const sourceMapUrl = mapMatch ? mapMatch[1] : null;

  // Secret pattern scan (values strictly redacted)
  lines.forEach((lineText, idx) => {
    for (const pat of SECRET_PATTERNS) {
      pat.regex.lastIndex = 0;
      const match = pat.regex.exec(lineText);
      if (match) {
        findings.push({
          severity: pat.severity,
          category: 'Secret Pattern',
          message: `Possible ${pat.name} detected (redacted)`,
          line: idx + 1,
          snippet: maskValue(match[0]),
        });
      }
    }
  });

  let ast: unknown = null;
  try {
    ast = parse(source, {
      sourceType: 'unambiguous',
      errorRecovery: true,
      allowReturnOutsideFunction: true,
      allowAwaitOutsideFunction: true,
      plugins: [
        'typescript',
        ...(isJsx ? (['jsx'] as const) : []),
        'decorators-legacy',
      ],
    });
    const errors = (ast as { errors?: Array<{ message?: string }> }).errors;
    if (Array.isArray(errors) && errors.length > 0) {
      parseErrors = errors.length;
      for (const e of errors.slice(0, 5)) {
        if (e?.message) parseWarnings.push(e.message);
      }
    }
  } catch (err) {
    parseErrors = 1;
    parseWarnings.push(err instanceof Error ? err.message : 'Unable to parse AST');
  }

  const recordEndpoint = (raw: string, line: number) => {
    const kind = classifyUrl(raw);
    if (!kind) return;
    const key = `${kind}:${raw}`;
    if (seenEndpoints.has(key) || endpoints.length >= 120) return;
    seenEndpoints.add(key);
    endpoints.push({ value: raw, kind, line });
  };

  const recordIpc = (
    channel: string,
    api: string,
    direction: JsIpcEntry['direction'],
    line: number,
  ) => {
    const key = `${direction}:${api}:${channel}`;
    if (seenIpc.has(key) || ipc.length >= 120) return;
    seenIpc.add(key);
    ipc.push({ channel, api, direction, line });
  };

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }

    const rec = node as Record<string, unknown>;
    const type = rec.type;
    if (typeof type !== 'string') return;
    astNodes += 1;
    const line = getLine(rec);

    if (type === 'ImportDeclaration') {
      const src = (rec.source as Record<string, unknown> | undefined)?.value;
      if (typeof src === 'string') {
        imports.push({ source: src, kind: 'es-import', line });
      }
    } else if (type === 'FunctionDeclaration') {
      functions += 1;
      const id = (rec.id as Record<string, unknown> | undefined)?.name;
      if (typeof id === 'string' && symbols.length < 150) {
        symbols.push({ name: id, kind: 'function', line });
      }
    } else if (type === 'ArrowFunctionExpression' || type === 'FunctionExpression') {
      functions += 1;
    } else if (type === 'ClassDeclaration') {
      const id = (rec.id as Record<string, unknown> | undefined)?.name;
      if (typeof id === 'string' && symbols.length < 150) {
        symbols.push({ name: id, kind: 'class', line });
      }
    } else if (type === 'ExportNamedDeclaration' || type === 'ExportDefaultDeclaration') {
      const decl = rec.declaration as Record<string, unknown> | undefined;
      const name = (decl?.id as Record<string, unknown> | undefined)?.name;
      if (typeof name === 'string' && symbols.length < 150) {
        symbols.push({ name, kind: 'export', line });
      }
    } else if (type === 'VariableDeclarator') {
      const id = (rec.id as Record<string, unknown> | undefined)?.name;
      const init = rec.init as Record<string, unknown> | undefined;
      if (
        typeof id === 'string' &&
        (init?.type === 'ArrowFunctionExpression' || init?.type === 'FunctionExpression') &&
        symbols.length < 150
      ) {
        symbols.push({ name: id, kind: 'arrow-fn', line });
      }
    } else if (type === 'StringLiteral' && typeof rec.value === 'string') {
      recordEndpoint(rec.value, line);
    } else if (
      type === 'TemplateLiteral' &&
      Array.isArray(rec.quasis) &&
      rec.quasis.length === 1
    ) {
      const cooked = ((rec.quasis[0] as Record<string, unknown>)?.value as Record<string, unknown> | undefined)
        ?.cooked;
      if (typeof cooked === 'string') recordEndpoint(cooked, line);
    } else if (type === 'NewExpression') {
      const calleeChain = getMemberChain(rec.callee as Record<string, unknown>);
      if (calleeChain === 'WebSocket') {
        const arg = firstStringArg(rec.arguments);
        if (arg) recordEndpoint(arg, line);
      }
      if (calleeChain === 'Function') {
        findings.push({
          severity: 'warning',
          category: 'Dynamic Execution',
          message: 'Dynamic code construction via new Function()',
          line,
        });
      }
    } else if (type === 'CallExpression') {
      const callee = rec.callee as Record<string, unknown> | undefined;
      const calleeChain = getMemberChain(callee);
      const arg0 = firstStringArg(rec.arguments);

      if (callee?.type === 'Import' && arg0) {
        imports.push({ source: arg0, kind: 'dynamic-import', line });
      } else if (calleeChain === 'require' && arg0) {
        imports.push({ source: arg0, kind: 'require', line });
      }

      // Electron IPC detection
      if (arg0) {
        if (/^ipcMain\.(handle|handleOnce|on|once)$/.test(calleeChain)) {
          recordIpc(arg0, calleeChain, 'main-handler', line);
        } else if (/^ipcRenderer\.(invoke|send|sendSync|on|once)$/.test(calleeChain)) {
          recordIpc(arg0, calleeChain, 'renderer-invoke', line);
        } else if (/^contextBridge\.exposeInMainWorld$/.test(calleeChain)) {
          recordIpc(arg0, calleeChain, 'preload-bridge', line);
        } else if (/\.webContents\.send$/.test(calleeChain)) {
          recordIpc(arg0, calleeChain, 'webcontents-send', line);
        }
      }

      // Browser storage keys
      if (
        arg0 &&
        /^(localStorage|sessionStorage)\.(getItem|setItem|removeItem)$/.test(calleeChain)
      ) {
        storageKeys.push({ key: arg0, api: calleeChain, line });
      }

      // Dangerous sinks
      const leaf = calleeChain.split('.').pop() ?? calleeChain;
      const sink = DANGEROUS_SINKS.get(leaf);
      if (sink && (calleeChain === leaf || calleeChain.endsWith(`.${leaf}`))) {
        if (!(leaf === 'exec' && /RegExp|regex|pattern/i.test(calleeChain))) {
          findings.push({
            severity: sink.severity,
            category: 'Code Execution / Sink',
            message: sink.message,
            line,
            snippet: calleeChain,
          });
        }
      }
    } else if (type === 'MemberExpression') {
      const chain = getMemberChain(rec);
      if (chain.endsWith('.innerHTML') || chain === 'dangerouslySetInnerHTML') {
        findings.push({
          severity: 'warning',
          category: 'DOM Injection Surface',
          message: `Direct HTML sink reference (${chain})`,
          line,
        });
      }
    }

    for (const key of Object.keys(rec)) {
      if (key === 'loc' || key === 'start' || key === 'end' || key === 'extra' || key === 'comments' || key === 'tokens') {
        continue;
      }
      const val = rec[key];
      if (val && typeof val === 'object') walk(val);
    }
  };

  if (ast && typeof ast === 'object') {
    walk((ast as { program?: unknown }).program ?? ast);
  }

  // Flag nodeIntegration / contextIsolation: false security risks in Electron
  if (/nodeIntegration\s*:\s*true/.test(source)) {
    const idx = lines.findIndex((l) => /nodeIntegration\s*:\s*true/.test(l));
    findings.push({
      severity: 'high',
      category: 'Electron Hardening',
      message: 'nodeIntegration is enabled (renderer gets direct Node.js access)',
      line: idx >= 0 ? idx + 1 : 1,
    });
  }
  if (/contextIsolation\s*:\s*false/.test(source)) {
    const idx = lines.findIndex((l) => /contextIsolation\s*:\s*false/.test(l));
    findings.push({
      severity: 'high',
      category: 'Electron Hardening',
      message: 'contextIsolation is disabled (preload globals share renderer world)',
      line: idx >= 0 ? idx + 1 : 1,
    });
  }

  return {
    language: isTs ? (isJsx ? 'TypeScript JSX' : 'TypeScript') : isJsx ? 'JavaScript JSX' : 'JavaScript',
    metrics: {
      lines: lines.length,
      bytes: new TextEncoder().encode(source).byteLength,
      astNodes,
      functions,
      imports: imports.length,
      ipcChannels: ipc.length,
      endpoints: endpoints.length,
      parseErrors,
    },
    imports: imports.slice(0, 120),
    ipc,
    endpoints,
    symbols,
    storageKeys: storageKeys.slice(0, 80),
    findings: findings.slice(0, 100),
    sourceMapUrl,
    parseWarnings,
  };
}
