export type EvidenceKind =
  | 'javascript'
  | 'binary'
  | 'evm'
  | 'har'
  | 'dependencies';

export interface AiExplanation {
  summary: string;
  keyFindings: string[];
  architectureNotes: string[];
  unknownsAndLimits: string[];
  nextCliCommands: string[];
  model: string;
  generatedAt: string;
}

export interface EvidenceRecord {
  id: string;
  kind: EvidenceKind;
  title: string;
  targetName: string;
  createdAt: string;
  summaryLine: string;
  payload: unknown;
  aiExplanation?: AiExplanation;
}

export interface JsImportEntry {
  source: string;
  kind: 'es-import' | 'dynamic-import' | 'require';
  line: number;
}

export interface JsIpcEntry {
  channel: string;
  api: string;
  direction: 'main-handler' | 'renderer-invoke' | 'preload-bridge' | 'webcontents-send';
  line: number;
}

export interface JsEndpointEntry {
  value: string;
  kind: 'url' | 'api-path' | 'websocket';
  line: number;
}

export interface JsSymbolEntry {
  name: string;
  kind: 'function' | 'class' | 'export' | 'arrow-fn';
  line: number;
}

export interface JsFindingEntry {
  severity: 'info' | 'warning' | 'high';
  category: string;
  message: string;
  line: number;
  snippet?: string;
}

export interface JsAnalysisResult {
  language: string;
  metrics: {
    lines: number;
    bytes: number;
    astNodes: number;
    functions: number;
    imports: number;
    ipcChannels: number;
    endpoints: number;
    parseErrors: number;
  };
  imports: JsImportEntry[];
  ipc: JsIpcEntry[];
  endpoints: JsEndpointEntry[];
  symbols: JsSymbolEntry[];
  storageKeys: Array<{ key: string; api: string; line: number }>;
  findings: JsFindingEntry[];
  sourceMapUrl: string | null;
  parseWarnings: string[];
}

export interface BinarySectionSummary {
  name: string;
  detail: string;
  size: number;
  offset?: number;
}

export interface BinaryStringEntry {
  offset: number;
  value: string;
}

export interface BinaryAnalysisResult {
  fileName: string;
  size: number;
  sha256Preview?: string;
  format: string;
  formatDetail: string;
  architecture?: string;
  endianness?: 'Little Endian' | 'Big Endian';
  entryPoint?: string;
  entropyOverall: number;
  entropyAssessment: 'Low (Structured/Text)' | 'Moderate (Compiled Code)' | 'High (Compressed/Encrypted)';
  entropyBuckets: Array<{ startOffset: number; endOffset: number; entropy: number }>;
  fields: Array<{ label: string; value: string }>;
  sections: BinarySectionSummary[];
  wasmExports: Array<{ name: string; kind: string; index: number }>;
  wasmImports: Array<{ module: string; field: string; kind: string }>;
  strings: BinaryStringEntry[];
  hexPreview: Array<{ offset: string; hex: string; ascii: string }>;
  limitations: string[];
}

export interface EvmSelectorMatch {
  selector: string;
  offset: number;
  signatures: string[];
}

export interface EvmAnalysisResult {
  byteLength: number;
  kind: 'runtime-bytecode' | 'calldata' | 'empty';
  selectors: EvmSelectorMatch[];
  metadata: {
    detected: boolean;
    protocol: string | null;
    solcVersion: string | null;
    rawTrailerHex: string | null;
  };
  opcodes: Array<{ name: string; count: number; category: string }>;
  dangerousOpcodes: string[];
  limitations: string[];
}

export interface HarEntrySummary {
  index: number;
  method: string;
  url: string;
  origin: string;
  pathname: string;
  status: number;
  mimeType: string;
  size: number;
  durationMs: number;
  offsetMs: number;
  timings: {
    dns: number;
    connect: number;
    ssl: number;
    send: number;
    wait: number;
    receive: number;
  };
  graphqlOperation: string | null;
  redactedAuthHeader: boolean;
  responseKeys: string[];
}

export interface HarAnalysisResult {
  entryCount: number;
  totalBytes: number;
  totalDurationMs: number;
  statusCounts: Array<{ group: string; count: number }>;
  origins: Array<{ origin: string; requests: number; bytes: number }>;
  graphqlCount: number;
  authHeaderCount: number;
  entries: HarEntrySummary[];
  limitations: string[];
}

export interface DependencyAuditItem {
  name: string;
  declaredVersion: string;
  normalizedVersion: string;
  section: 'dependencies' | 'devDependencies';
  latestVersion: string | null;
  license: string | null;
  deprecated: string | null;
  vulnerabilities: Array<{
    id: string;
    summary: string;
    severity: string;
    fixedIn: string | null;
    url: string;
  }>;
}

export interface DependencyAuditResponse {
  scannedAt: string;
  packageCount: number;
  vulnerablePackages: number;
  totalVulnerabilities: number;
  items: DependencyAuditItem[];
  sources: string[];
  warnings: string[];
}

export interface RepoIntelResponse {
  fullName: string;
  description: string;
  stars: number;
  forks: number;
  openIssues: number;
  license: string;
  defaultBranch: string;
  latestRelease: {
    tag: string;
    name: string;
    publishedAt: string;
    url: string;
  } | null;
  htmlUrl: string;
  fetchedAt: string;
  cached: boolean;
  source: 'github-live' | 'fallback-snapshot';
  note?: string;
}

export interface HealthResponse {
  status: 'ok';
  version: string;
  services: {
    geminiConfigured: boolean;
    geminiModel: string;
    githubTokenConfigured: boolean;
    osvApi: string;
    openChainApi: string;
    npmRegistryApi: string;
  };
}
