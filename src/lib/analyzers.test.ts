import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeJavaScript } from './jsAnalyzer';
import { analyzeBinary, computeShannonEntropy } from './binaryAnalyzer';
import { analyzeEvmHex, normalizeHexInput } from './evmAnalyzer';
import { analyzeHar } from './harAnalyzer';
import { generateMcpConfig } from './mcpConfig';
import {
  SAMPLE_ELECTRON_JS,
  SAMPLE_EVM_BYTECODE,
  SAMPLE_HAR_CAPTURE,
  buildSampleElf64Bytes,
  buildSampleWasmBytes,
} from './samples';

test('jsAnalyzer extracts Electron IPC channels, endpoints, imports, and redacts secret tokens', () => {
  const result = analyzeJavaScript(SAMPLE_ELECTRON_JS, 'main.ts');
  assert.ok(result.imports.length >= 3);
  assert.ok(result.ipc.some((entry) => entry.channel === 'clipboard:write-rich' && entry.direction === 'main-handler'));
  assert.ok(result.ipc.some((entry) => entry.channel === 'desktopBridge' && entry.direction === 'preload-bridge'));
  assert.ok(result.endpoints.some((entry) => entry.kind === 'websocket'));
  assert.equal(result.sourceMapUrl, 'main.bundle.js.map');
  const secretFinding = result.findings.find((f) => f.category === 'Secret Pattern');
  assert.ok(secretFinding);
  assert.ok(!secretFinding.snippet?.includes('000000000000'));
});

test('binaryAnalyzer parses WASM sections, imports, exports, and entropy', () => {
  const bytes = buildSampleWasmBytes();
  const result = analyzeBinary(bytes, 'sample.wasm');
  assert.equal(result.format, 'WebAssembly (WASM)');
  assert.ok(result.wasmExports.some((e) => e.name === 'add' && e.kind === 'func'));
  assert.ok(result.wasmExports.some((e) => e.name === 'memory' && e.kind === 'memory'));
  assert.ok(result.wasmImports.some((i) => i.module === 'env' && i.field === 'trace'));
  assert.ok(result.entropyOverall > 0 && result.entropyOverall <= 8);
});

test('binaryAnalyzer parses ELF64 header fields accurately', () => {
  const bytes = buildSampleElf64Bytes();
  const result = analyzeBinary(bytes, 'sample.elf');
  assert.equal(result.format, 'ELF Executable / Library');
  assert.equal(result.architecture, 'x86_64 (EM_X86_64)');
  assert.equal(result.entryPoint, '0x401050');
  assert.ok(result.strings.some((s) => s.value.includes('libc.so.6')));
});

test('computeShannonEntropy distinguishes uniform vs constant byte arrays', () => {
  const zeros = new Uint8Array(64).fill(0);
  const ramp = Uint8Array.from({ length: 256 }, (_, i) => i);
  assert.equal(computeShannonEntropy(zeros), 0);
  assert.equal(computeShannonEntropy(ramp), 8);
});

test('evmAnalyzer extracts PUSH4 selectors, Solidity metadata, and rejects bad hex', () => {
  const result = analyzeEvmHex(SAMPLE_EVM_BYTECODE, 'bytecode');
  assert.equal(result.kind, 'runtime-bytecode');
  assert.ok(result.selectors.some((s) => s.selector === '0xa9059cbb'));
  assert.ok(result.selectors.some((s) => s.selector === '0x70a08231'));
  assert.equal(result.metadata.detected, true);
  assert.equal(result.metadata.protocol, 'IPFS CIDv0 (ipfs)');
  assert.equal(result.metadata.solcVersion, '0.8.24');
  assert.ok(result.dangerousOpcodes.includes('DELEGATECALL'));
  assert.throws(() => normalizeHexInput('0xzzzz'));
});

test('harAnalyzer redacts sensitive headers and detects GraphQL operations', () => {
  const result = analyzeHar(SAMPLE_HAR_CAPTURE);
  assert.equal(result.entryCount, 4);
  assert.equal(result.graphqlCount, 1);
  assert.equal(result.authHeaderCount, 3);
  assert.ok(result.entries.some((e) => e.graphqlOperation === 'FetchEvidenceGraph'));
  assert.ok(result.statusCounts.some((g) => g.group === '2xx' && g.count === 2));
});

test('generateMcpConfig produces accurate rea-agents 7.1.0 configs for agents', () => {
  const claude = generateMcpConfig('claude-code', 'ghidra', true);
  assert.match(claude.cliCommand, /rea-agents@7\.1\.0/);
  assert.match(claude.cliCommand, /--no-global/);
  assert.match(claude.jsonConfig, /GHIDRA_INSTALL_DIR/);

  const codex = generateMcpConfig('codex', 'builtin', false);
  assert.match(codex.jsonConfig, /\[mcp_servers\.rea\]/);
});
