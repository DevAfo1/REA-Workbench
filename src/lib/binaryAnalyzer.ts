import type {
  BinaryAnalysisResult,
  BinarySectionSummary,
  BinaryStringEntry,
} from './types';

const WASM_SECTION_NAMES: Record<number, string> = {
  0: 'Custom',
  1: 'Type',
  2: 'Import',
  3: 'Function',
  4: 'Table',
  5: 'Memory',
  6: 'Global',
  7: 'Export',
  8: 'Start',
  9: 'Element',
  10: 'Code',
  11: 'Data',
  12: 'DataCount',
};

const WASM_KIND_NAMES: Record<number, string> = {
  0: 'func',
  1: 'table',
  2: 'memory',
  3: 'global',
};

const ELF_MACHINES: Record<number, string> = {
  0x03: 'x86 (EM_386)',
  0x08: 'MIPS',
  0x14: 'PowerPC',
  0x28: 'ARM 32-bit',
  0x3e: 'x86_64 (EM_X86_64)',
  0xb7: 'AArch64 (ARM64)',
  0xf3: 'RISC-V',
};

const ELF_TYPES: Record<number, string> = {
  1: 'REL (Relocatable)',
  2: 'EXEC (Executable)',
  3: 'DYN (Shared / PIE)',
  4: 'CORE (Core dump)',
};

const PE_MACHINES: Record<number, string> = {
  0x014c: 'x86 (I386)',
  0x8664: 'x86_64 (AMD64)',
  0xaa64: 'ARM64',
  0x01c4: 'ARM Thumb-2',
};

const MACHO_CPUS: Record<number, string> = {
  0x00000007: 'x86',
  0x01000007: 'x86_64',
  0x0000000c: 'ARM',
  0x0100000c: 'ARM64',
};

export function computeShannonEntropy(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  const counts = new Uint32Array(256);
  for (let i = 0; i < bytes.length; i += 1) {
    counts[bytes[i]] += 1;
  }
  let entropy = 0;
  const len = bytes.length;
  for (let i = 0; i < 256; i += 1) {
    const c = counts[i];
    if (c === 0) continue;
    const p = c / len;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(3));
}

function readUleb128(bytes: Uint8Array, offset: number): { value: number; next: number } {
  let result = 0;
  let shift = 0;
  let pos = offset;
  while (pos < bytes.length && shift < 35) {
    const byte = bytes[pos++];
    result |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) break;
    shift += 7;
  }
  return { value: result >>> 0, next: pos };
}

function readUtf8String(bytes: Uint8Array, offset: number, length: number): string {
  const slice = bytes.subarray(offset, Math.min(bytes.length, offset + length));
  return new TextDecoder('utf-8', { fatal: false }).decode(slice);
}

function extractAsciiStrings(bytes: Uint8Array, minLen = 4, limit = 80): BinaryStringEntry[] {
  const results: BinaryStringEntry[] = [];
  let start = -1;
  let current = '';

  for (let i = 0; i < bytes.length && results.length < limit; i += 1) {
    const b = bytes[i];
    if (b >= 0x20 && b <= 0x7e) {
      if (start === -1) start = i;
      current += String.fromCharCode(b);
    } else {
      if (current.length >= minLen) {
        results.push({ offset: start, value: current.slice(0, 120) });
      }
      start = -1;
      current = '';
    }
  }
  if (current.length >= minLen && results.length < limit) {
    results.push({ offset: start, value: current.slice(0, 120) });
  }
  return results;
}

function buildHexPreview(bytes: Uint8Array, maxBytes = 256): Array<{ offset: string; hex: string; ascii: string }> {
  const rows: Array<{ offset: string; hex: string; ascii: string }> = [];
  const cap = Math.min(bytes.length, maxBytes);
  for (let i = 0; i < cap; i += 16) {
    const slice = bytes.subarray(i, Math.min(cap, i + 16));
    const hexParts: string[] = [];
    let ascii = '';
    for (let j = 0; j < 16; j += 1) {
      if (j < slice.length) {
        const b = slice[j];
        hexParts.push(b.toString(16).padStart(2, '0'));
        ascii += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.';
      } else {
        hexParts.push('  ');
      }
    }
    rows.push({
      offset: `0x${i.toString(16).padStart(6, '0')}`,
      hex: `${hexParts.slice(0, 8).join(' ')}  ${hexParts.slice(8).join(' ')}`,
      ascii,
    });
  }
  return rows;
}

function parseWasm(bytes: Uint8Array): {
  version: number;
  sections: BinarySectionSummary[];
  exports: Array<{ name: string; kind: string; index: number }>;
  imports: Array<{ module: string; field: string; kind: string }>;
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = bytes.length >= 8 ? view.getUint32(4, true) : 0;
  const sections: BinarySectionSummary[] = [];
  const exports: Array<{ name: string; kind: string; index: number }> = [];
  const imports: Array<{ module: string; field: string; kind: string }> = [];

  let pos = 8;
  while (pos < bytes.length && sections.length < 64) {
    const secId = bytes[pos++];
    const sizeInfo = readUleb128(bytes, pos);
    pos = sizeInfo.next;
    const secEnd = Math.min(bytes.length, pos + sizeInfo.value);
    const secName = WASM_SECTION_NAMES[secId] ?? `Unknown (${secId})`;

    if (secId === 0 && pos < secEnd) {
      const nameLen = readUleb128(bytes, pos);
      const customName = readUtf8String(bytes, nameLen.next, nameLen.value);
      sections.push({ name: 'Custom', detail: customName || 'unnamed', size: sizeInfo.value, offset: pos });
    } else if (secId === 2 && pos < secEnd) {
      // Import section
      const countInfo = readUleb128(bytes, pos);
      let cursor = countInfo.next;
      for (let i = 0; i < countInfo.value && cursor < secEnd && imports.length < 100; i += 1) {
        const modLen = readUleb128(bytes, cursor);
        const mod = readUtf8String(bytes, modLen.next, modLen.value);
        cursor = modLen.next + modLen.value;
        const fieldLen = readUleb128(bytes, cursor);
        const field = readUtf8String(bytes, fieldLen.next, fieldLen.value);
        cursor = fieldLen.next + fieldLen.value;
        const kindByte = bytes[cursor++] ?? 255;
        const kind = WASM_KIND_NAMES[kindByte] ?? `kind-${kindByte}`;
        if (kindByte === 0) {
          cursor = readUleb128(bytes, cursor).next;
        } else if (kindByte === 1) {
          cursor += 1;
          const flags = bytes[cursor++] ?? 0;
          cursor = readUleb128(bytes, cursor).next;
          if (flags & 1) cursor = readUleb128(bytes, cursor).next;
        } else if (kindByte === 2) {
          const flags = bytes[cursor++] ?? 0;
          cursor = readUleb128(bytes, cursor).next;
          if (flags & 1) cursor = readUleb128(bytes, cursor).next;
        } else if (kindByte === 3) {
          cursor += 2;
        }
        imports.push({ module: mod, field, kind });
      }
      sections.push({ name: secName, detail: `${countInfo.value} import(s)`, size: sizeInfo.value, offset: pos });
    } else if (secId === 7 && pos < secEnd) {
      // Export section
      const countInfo = readUleb128(bytes, pos);
      let cursor = countInfo.next;
      for (let i = 0; i < countInfo.value && cursor < secEnd && exports.length < 100; i += 1) {
        const nameLen = readUleb128(bytes, cursor);
        const name = readUtf8String(bytes, nameLen.next, nameLen.value);
        cursor = nameLen.next + nameLen.value;
        const kindByte = bytes[cursor++] ?? 255;
        const idxInfo = readUleb128(bytes, cursor);
        cursor = idxInfo.next;
        exports.push({ name, kind: WASM_KIND_NAMES[kindByte] ?? `kind-${kindByte}`, index: idxInfo.value });
      }
      sections.push({ name: secName, detail: `${countInfo.value} export(s)`, size: sizeInfo.value, offset: pos });
    } else {
      sections.push({ name: secName, detail: `section id ${secId}`, size: sizeInfo.value, offset: pos });
    }
    pos = secEnd;
  }

  return { version, sections, exports, imports };
}

export function analyzeBinary(bytes: Uint8Array, fileName = 'artifact.bin'): BinaryAnalysisResult {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fields: Array<{ label: string; value: string }> = [];
  const sections: BinarySectionSummary[] = [];
  let wasmExports: Array<{ name: string; kind: string; index: number }> = [];
  let wasmImports: Array<{ module: string; field: string; kind: string }> = [];
  const limitations: string[] = [];

  let format = 'Unknown / Raw Binary';
  let formatDetail = 'Unrecognized magic signature; inspected entropy and strings only.';
  let architecture: string | undefined;
  let endianness: 'Little Endian' | 'Big Endian' | undefined;
  let entryPoint: string | undefined;

  const b0 = bytes[0] ?? -1;
  const b1 = bytes[1] ?? -1;
  const b2 = bytes[2] ?? -1;
  const b3 = bytes[3] ?? -1;

  if (b0 === 0x00 && b1 === 0x61 && b2 === 0x73 && b3 === 0x6d && bytes.length >= 8) {
    format = 'WebAssembly (WASM)';
    endianness = 'Little Endian';
    const parsed = parseWasm(bytes);
    formatDetail = `Binary WASM module v${parsed.version}`;
    sections.push(...parsed.sections);
    wasmExports = parsed.exports;
    wasmImports = parsed.imports;
    fields.push(
      { label: 'Magic', value: '00 61 73 6d (\\0asm)' },
      { label: 'Version', value: String(parsed.version) },
      { label: 'Sections', value: String(parsed.sections.length) },
      { label: 'Exports', value: String(parsed.exports.length) },
      { label: 'Imports', value: String(parsed.imports.length) },
    );
    limitations.push('WAT text disassembly requires WABT (`wasm2wat`) locally via `npx rea-agents`.');
  } else if (b0 === 0x7f && b1 === 0x45 && b2 === 0x4c && b3 === 0x46 && bytes.length >= 52) {
    format = 'ELF Executable / Library';
    const eiClass = bytes[4];
    const is64 = eiClass === 2;
    const isLE = bytes[5] === 1;
    endianness = isLE ? 'Little Endian' : 'Big Endian';
    const eType = view.getUint16(16, isLE);
    const eMachine = view.getUint16(18, isLE);
    architecture = ELF_MACHINES[eMachine] ?? `Machine 0x${eMachine.toString(16)}`;
    formatDetail = `${is64 ? 'ELF64' : 'ELF32'} · ${ELF_TYPES[eType] ?? `Type ${eType}`}`;
    const entry = is64
      ? `0x${view.getBigUint64(24, isLE).toString(16)}`
      : `0x${view.getUint32(24, isLE).toString(16)}`;
    entryPoint = entry;
    const ePhnum = bytes.length >= (is64 ? 58 : 46) ? view.getUint16(is64 ? 56 : 44, isLE) : 0;
    const eShnum = bytes.length >= (is64 ? 62 : 50) ? view.getUint16(is64 ? 60 : 48, isLE) : 0;
    fields.push(
      { label: 'Class', value: is64 ? 'ELF64 (64-bit)' : 'ELF32 (32-bit)' },
      { label: 'Endianness', value: endianness },
      { label: 'Type', value: ELF_TYPES[eType] ?? String(eType) },
      { label: 'Architecture', value: architecture },
      { label: 'Entry Point', value: entry },
      { label: 'Program Headers', value: String(ePhnum) },
      { label: 'Section Headers', value: String(eShnum) },
    );
    limitations.push('Full native decompilation requires Ghidra, Rizin, Hopper, or IDA Pro via local `rea-agents`.');
  } else if (b0 === 0x4d && b1 === 0x5a && bytes.length >= 64) {
    format = 'PE / COFF (Windows)';
    endianness = 'Little Endian';
    const peOffset = view.getUint32(60, true);
    if (peOffset + 24 < bytes.length &&
      bytes[peOffset] === 0x50 && bytes[peOffset + 1] === 0x45 &&
      bytes[peOffset + 2] === 0x00 && bytes[peOffset + 3] === 0x00) {
      const machine = view.getUint16(peOffset + 4, true);
      const numSections = view.getUint16(peOffset + 6, true);
      const optMagic = peOffset + 26 <= bytes.length ? view.getUint16(peOffset + 24, true) : 0;
      const peKind = optMagic === 0x20b ? 'PE32+ (64-bit)' : optMagic === 0x10b ? 'PE32 (32-bit)' : 'COFF';
      architecture = PE_MACHINES[machine] ?? `Machine 0x${machine.toString(16)}`;
      formatDetail = `${peKind} · ${architecture}`;
      fields.push(
        { label: 'Format', value: peKind },
        { label: 'Architecture', value: architecture },
        { label: 'PE Header Offset', value: `0x${peOffset.toString(16)}` },
        { label: 'Sections', value: String(numSections) },
      );
    } else {
      formatDetail = 'DOS MZ header (PE signature out of bounds or DOS-only executable)';
      fields.push({ label: 'PE Offset Hint', value: `0x${peOffset.toString(16)}` });
    }
    limitations.push('Deep PE import/export and control-flow analysis requires Ghidra or IDA Pro locally.');
  } else if (
    (b0 === 0xcf && b1 === 0xfa && b2 === 0xed && b3 === 0xfe) ||
    (b0 === 0xce && b1 === 0xfa && b2 === 0xed && b3 === 0xfe) ||
    (b0 === 0xfe && b1 === 0xed && b2 === 0xfa && b3 === 0xcf) ||
    (b0 === 0xfe && b1 === 0xed && b2 === 0xfa && b3 === 0xce)
  ) {
    const isLE = b0 === 0xcf || b0 === 0xce;
    const is64 = b0 === 0xcf || b3 === 0xcf;
    endianness = isLE ? 'Little Endian' : 'Big Endian';
    format = 'Mach-O (macOS / iOS)';
    if (bytes.length >= 20) {
      const cpu = view.getUint32(4, isLE);
      const filetype = view.getUint32(12, isLE);
      const ncmds = view.getUint32(16, isLE);
      architecture = MACHO_CPUS[cpu] ?? `CPU 0x${cpu.toString(16)}`;
      formatDetail = `${is64 ? 'Mach-O 64-bit' : 'Mach-O 32-bit'} · ${architecture}`;
      fields.push(
        { label: 'Architecture', value: architecture },
        { label: 'Endianness', value: endianness },
        { label: 'File Type', value: String(filetype) },
        { label: 'Load Commands', value: String(ncmds) },
      );
    }
    limitations.push('ObjC/Swift metadata and decompilation require local `rea-agents` on macOS or Ghidra/Hopper.');
  } else if (b0 === 0xca && b1 === 0xfe && b2 === 0xba && b3 === 0xbe) {
    format = 'Java Class / Universal Mach-O';
    endianness = 'Big Endian';
    const second = bytes.length >= 8 ? view.getUint32(4, false) : 0;
    formatDetail = second <= 20 ? `Universal Fat Mach-O (${second} slice(s))` : `JVM Classfile (major ${bytes[7]})`;
    fields.push({ label: 'Magic', value: 'CA FE BA BE' }, { label: 'Subtype', value: formatDetail });
  } else if (b0 === 0x50 && b1 === 0x4b && b2 === 0x03 && b3 === 0x04) {
    format = 'ZIP Container (APK / JAR / VSIX / DOCX)';
    formatDetail = 'PK\\x03\\x04 archive container detected';
    fields.push({ label: 'Magic', value: '50 4B 03 04' }, { label: 'Archive Size', value: `${bytes.length} bytes` });
    limitations.push('Full DEX/JAR member inspection requires local `rea-agents` with JADX or unzip.');
  } else if (bytes.length >= 16 && readUtf8String(bytes, 0, 15) === 'SQLite format 3') {
    format = 'SQLite 3 Database';
    endianness = 'Big Endian';
    const pageSize = bytes.length >= 18 ? view.getUint16(16, false) : 0;
    formatDetail = `SQLite 3 header (page size ${pageSize === 1 ? 65536 : pageSize} bytes)`;
    fields.push(
      { label: 'Magic', value: 'SQLite format 3' },
      { label: 'Page Size', value: String(pageSize === 1 ? 65536 : pageSize) },
      { label: 'Write Version', value: String(bytes[18]) },
      { label: 'Read Version', value: String(bytes[19]) },
    );
    limitations.push('Table schema snapshots require local `rea-agents inspect-sqlite-database`.');
  } else if (b0 === 0x25 && b1 === 0x50 && b2 === 0x44 && b3 === 0x46) {
    format = 'PDF Document';
    formatDetail = readUtf8String(bytes, 0, Math.min(8, bytes.length));
  } else if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47) {
    format = 'PNG Image';
    formatDetail = 'Portable Network Graphics container';
  } else {
    limitations.push('Unrecognized container magic; inspect printable strings and entropy profile below.');
  }

  const entropyOverall = computeShannonEntropy(bytes);
  const entropyAssessment =
    entropyOverall >= 7.0
      ? 'High (Compressed/Encrypted)'
      : entropyOverall >= 4.5
        ? 'Moderate (Compiled Code)'
        : 'Low (Structured/Text)';

  const bucketCount = Math.min(16, Math.max(1, Math.ceil(bytes.length / 64)));
  const bucketSize = Math.ceil(bytes.length / bucketCount);
  const entropyBuckets: Array<{ startOffset: number; endOffset: number; entropy: number }> = [];
  for (let i = 0; i < bucketCount && bytes.length > 0; i += 1) {
    const startOffset = i * bucketSize;
    const endOffset = Math.min(bytes.length, startOffset + bucketSize);
    if (startOffset >= endOffset) break;
    entropyBuckets.push({
      startOffset,
      endOffset,
      entropy: computeShannonEntropy(bytes.subarray(startOffset, endOffset)),
    });
  }

  return {
    fileName,
    size: bytes.length,
    format,
    formatDetail,
    architecture,
    endianness,
    entryPoint,
    entropyOverall,
    entropyAssessment,
    entropyBuckets,
    fields,
    sections,
    wasmExports,
    wasmImports,
    strings: extractAsciiStrings(bytes, 4, 80),
    hexPreview: buildHexPreview(bytes, 256),
    limitations,
  };
}
