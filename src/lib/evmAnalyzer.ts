import type { EvmAnalysisResult, EvmSelectorMatch } from './types';

const OPCODE_INFO: Record<number, { name: string; category: string; pushBytes?: number }> = {
  0x00: { name: 'STOP', category: 'Control' },
  0x01: { name: 'ADD', category: 'Arithmetic' },
  0x02: { name: 'MUL', category: 'Arithmetic' },
  0x03: { name: 'SUB', category: 'Arithmetic' },
  0x10: { name: 'LT', category: 'Comparison' },
  0x11: { name: 'GT', category: 'Comparison' },
  0x14: { name: 'EQ', category: 'Comparison' },
  0x15: { name: 'ISZERO', category: 'Comparison' },
  0x16: { name: 'AND', category: 'Bitwise' },
  0x17: { name: 'OR', category: 'Bitwise' },
  0x20: { name: 'KECCAK256', category: 'Crypto' },
  0x33: { name: 'CALLER', category: 'Env' },
  0x34: { name: 'CALLVALUE', category: 'Env' },
  0x35: { name: 'CALLDATALOAD', category: 'Env' },
  0x36: { name: 'CALLDATASIZE', category: 'Env' },
  0x50: { name: 'POP', category: 'Stack' },
  0x51: { name: 'MLOAD', category: 'Memory' },
  0x52: { name: 'MSTORE', category: 'Memory' },
  0x54: { name: 'SLOAD', category: 'Storage' },
  0x55: { name: 'SSTORE', category: 'Storage' },
  0x56: { name: 'JUMP', category: 'Control' },
  0x57: { name: 'JUMPI', category: 'Control' },
  0x5b: { name: 'JUMPDEST', category: 'Control' },
  0xf0: { name: 'CREATE', category: 'System' },
  0xf1: { name: 'CALL', category: 'System' },
  0xf2: { name: 'CALLCODE', category: 'System' },
  0xf3: { name: 'RETURN', category: 'Control' },
  0xf4: { name: 'DELEGATECALL', category: 'System' },
  0xf5: { name: 'CREATE2', category: 'System' },
  0xfa: { name: 'STATICCALL', category: 'System' },
  0xfd: { name: 'REVERT', category: 'Control' },
  0xff: { name: 'SELFDESTRUCT', category: 'System' },
};

const DANGEROUS = new Set(['DELEGATECALL', 'SELFDESTRUCT', 'CALLCODE', 'CREATE', 'CREATE2']);

export function normalizeHexInput(input: string): Uint8Array {
  const cleaned = input.replace(/^0x/i, '').replace(/\s+/g, '').toLowerCase();
  if (!cleaned) return new Uint8Array(0);
  if (!/^[0-9a-f]+$/.test(cleaned)) {
    throw new Error('Input contains non-hexadecimal characters. Provide raw hex bytecode or calldata.');
  }
  if (cleaned.length % 2 !== 0) {
    throw new Error('Hex input has an odd number of characters.');
  }
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 1) {
    s += bytes[i].toString(16).padStart(2, '0');
  }
  return s;
}

function detectSolidityMetadata(hex: string): EvmAnalysisResult['metadata'] {
  if (hex.length < 8) {
    return { detected: false, protocol: null, solcVersion: null, rawTrailerHex: null };
  }
  const trailerLenHex = hex.slice(-4);
  const trailerLenBytes = parseInt(trailerLenHex, 16);
  if (trailerLenBytes > 0 && trailerLenBytes <= 256 && (trailerLenBytes + 2) * 2 <= hex.length) {
    const startIdx = hex.length - (trailerLenBytes + 2) * 2;
    const trailerHex = hex.slice(startIdx, hex.length - 4);
    if (trailerHex.startsWith('a1') || trailerHex.startsWith('a2') || trailerHex.startsWith('a3')) {
      let protocol: string | null = 'CBOR Metadata Trailer';
      if (trailerHex.includes('6469706673')) protocol = 'IPFS CIDv0 (ipfs)';
      else if (trailerHex.includes('65627a7a7230')) protocol = 'Swarm BZZR0';
      else if (trailerHex.includes('65627a7a7231')) protocol = 'Swarm BZZR1';

      let solcVersion: string | null = null;
      const solcIdx = trailerHex.indexOf('64736f6c6343');
      if (solcIdx !== -1 && solcIdx + 18 <= trailerHex.length) {
        const major = parseInt(trailerHex.slice(solcIdx + 12, solcIdx + 14), 16);
        const minor = parseInt(trailerHex.slice(solcIdx + 14, solcIdx + 16), 16);
        const patch = parseInt(trailerHex.slice(solcIdx + 16, solcIdx + 18), 16);
        solcVersion = `${major}.${minor}.${patch}`;
      }
      return {
        detected: true,
        protocol,
        solcVersion,
        rawTrailerHex: trailerHex,
      };
    }
  }
  return { detected: false, protocol: null, solcVersion: null, rawTrailerHex: null };
}

export function analyzeEvmHex(input: string, mode: 'auto' | 'bytecode' | 'calldata' = 'auto'): EvmAnalysisResult {
  const bytes = normalizeHexInput(input);
  if (bytes.length === 0) {
    return {
      byteLength: 0,
      kind: 'empty',
      selectors: [],
      metadata: { detected: false, protocol: null, solcVersion: null, rawTrailerHex: null },
      opcodes: [],
      dangerousOpcodes: [],
      limitations: ['Provide runtime bytecode or transaction calldata hex to analyze.'],
    };
  }

  const hex = bytesToHex(bytes);
  const metadata = detectSolidityMetadata(hex);
  const isCalldata =
    mode === 'calldata' || (mode === 'auto' && bytes.length <= 260 && (bytes.length - 4) % 32 === 0 && !metadata.detected);

  if (isCalldata && bytes.length >= 4) {
    const sel = `0x${bytesToHex(bytes.subarray(0, 4))}`;
    return {
      byteLength: bytes.length,
      kind: 'calldata',
      selectors: [{ selector: sel, offset: 0, signatures: [] }],
      metadata,
      opcodes: [],
      dangerousOpcodes: [],
      limitations: ['Calldata contains a single leading 4-byte selector; ABI argument decoding uses OpenChain lookup.'],
    };
  }

  const selectors: EvmSelectorMatch[] = [];
  const seenSelectors = new Set<string>();
  const opcodeCounts = new Map<string, { count: number; category: string }>();
  const dangerousSet = new Set<string>();

  let pc = 0;
  const codeEnd = metadata.detected && metadata.rawTrailerHex
    ? Math.max(0, bytes.length - metadata.rawTrailerHex.length / 2 - 2)
    : bytes.length;

  while (pc < codeEnd) {
    const op = bytes[pc];
    if (op >= 0x60 && op <= 0x7f) {
      const pushLen = op - 0x5f;
      const opName = `PUSH${pushLen}`;
      const existing = opcodeCounts.get(opName);
      opcodeCounts.set(opName, { count: (existing?.count ?? 0) + 1, category: 'Push' });

      if (op === 0x63 && pc + 5 <= codeEnd) {
        // PUSH4 often represents function dispatcher selectors
        const sel = `0x${bytesToHex(bytes.subarray(pc + 1, pc + 5))}`;
        if (sel !== '0x00000000' && sel !== '0xffffffff' && !seenSelectors.has(sel)) {
          seenSelectors.add(sel);
          selectors.push({ selector: sel, offset: pc, signatures: [] });
        }
      }
      pc += 1 + pushLen;
      continue;
    }

    let opName: string;
    let category: string;
    if (op >= 0x80 && op <= 0x8f) {
      opName = `DUP${op - 0x7f}`;
      category = 'Stack';
    } else if (op >= 0x90 && op <= 0x9f) {
      opName = `SWAP${op - 0x8f}`;
      category = 'Stack';
    } else if (OPCODE_INFO[op]) {
      opName = OPCODE_INFO[op].name;
      category = OPCODE_INFO[op].category;
    } else {
      opName = `OP_0x${op.toString(16).padStart(2, '0')}`;
      category = 'Other';
    }

    const existing = opcodeCounts.get(opName);
    opcodeCounts.set(opName, { count: (existing?.count ?? 0) + 1, category });
    if (DANGEROUS.has(opName)) dangerousSet.add(opName);
    pc += 1;
  }

  const opcodes = Array.from(opcodeCounts.entries())
    .map(([name, info]) => ({ name, count: info.count, category: info.category }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 24);

  return {
    byteLength: bytes.length,
    kind: 'runtime-bytecode',
    selectors: selectors.slice(0, 64),
    metadata,
    opcodes,
    dangerousOpcodes: Array.from(dangerousSet),
    limitations: [
      '4-byte selector extraction scans PUSH4 literals and can include non-dispatcher constants.',
      'Signature resolution queries the free OpenChain database; hash collisions are possible.',
    ],
  };
}
