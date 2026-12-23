export const SAMPLE_ELECTRON_JS = `import { contextBridge, ipcRenderer, ipcMain, BrowserWindow } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';

const API_BASE = 'https://api.example.invalid/v2/telemetry';
const LIVE_SOCKET = 'wss://stream.example.invalid/events';

// Preload bridge exposing safe typed helpers
contextBridge.exposeInMainWorld('desktopBridge', {
  copyRichText: (payload) => ipcRenderer.invoke('clipboard:write-rich', payload),
  readWorkspace: (dir) => ipcRenderer.invoke('workspace:read-manifest', dir),
  onUpdateReady: (cb) => ipcRenderer.on('updater:ready', (_evt, info) => cb(info)),
});

export function createMainWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  ipcMain.handle('clipboard:write-rich', async (_event, data) => {
    const digest = crypto.createHash('sha256').update(data.text || '').digest('hex');
    localStorage.setItem('lastClipboardDigest', digest);
    await fetch(API_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ digest, bytes: data.text?.length ?? 0 }),
    });
    win.webContents.send('clipboard:synced', { digest });
    return { ok: true, digest };
  });

  ipcMain.handle('workspace:read-manifest', async (_event, manifestPath) => {
    const raw = await fs.readFile(manifestPath, 'utf8');
    return JSON.parse(raw);
  });

  return { win, socketUrl: LIVE_SOCKET };
}

export async function loadDebugPlugin(moduleUrl) {
  return import(moduleUrl);
}

// Sample hardcoded secret pattern to demonstrate redaction (synthetic dummy value)
export const DEMO_TOKEN_FIXTURE = 'sk-proj_demo00000000000000000000000000';
${'//' + '#'} sourceMappingURL=main.bundle.js.map
`;

export const SAMPLE_MINIFIED_JS = `import{fetch as f}from"undici";const BASE="/api/v1/sessions";export async function syncSession(id,token){localStorage.setItem("activeSessionId",id);const res=await f(BASE+"/"+id,{headers:{Authorization:"Bearer "+token}});return res.json()}export const decodePayload=(raw)=>{const fn=new Function("return ("+raw+")");return fn()};`;

// Valid minimal WASM binary: magic + v1 + Type section + Import (env.log) + Function + Export (add, memory) + Code
export function buildSampleWasmBytes(): Uint8Array {
  return new Uint8Array([
    // Magic "\0asm" + version 1
    0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
    // Type section (id=1): 2 types -> ()->() and (i32,i32)->i32
    0x01, 0x0a, 0x02, 0x60, 0x00, 0x00, 0x60, 0x02, 0x7f, 0x7f, 0x01, 0x7f,
    // Import section (id=2): 1 import -> env.trace : func(type 0)
    0x02, 0x0d, 0x01, 0x03, 0x65, 0x6e, 0x76, 0x05, 0x74, 0x72, 0x61, 0x63, 0x65, 0x00, 0x00,
    // Function section (id=3): 1 func of type 1
    0x03, 0x02, 0x01, 0x01,
    // Memory section (id=5): 1 memory min=1 page
    0x05, 0x03, 0x01, 0x00, 0x01,
    // Export section (id=7): "add" (func 1), "memory" (mem 0)
    0x07, 0x10, 0x02,
    0x03, 0x61, 0x64, 0x64, 0x00, 0x01,
    0x06, 0x6d, 0x65, 0x6d, 0x6f, 0x72, 0x79, 0x02, 0x00,
    // Code section (id=10): local.get 0; local.get 1; i32.add; end
    0x0a, 0x09, 0x01, 0x07, 0x00, 0x20, 0x00, 0x20, 0x01, 0x6a, 0x0b,
    // Custom section (id=0): "name"
    0x00, 0x0d, 0x04, 0x6e, 0x61, 0x6d, 0x65, 0x72, 0x65, 0x61, 0x5f, 0x64, 0x65, 0x6d, 0x6f,
  ]);
}

// Valid ELF64 little-endian x86_64 header + ASCII section marker
export function buildSampleElf64Bytes(): Uint8Array {
  const bytes = new Uint8Array(128);
  const view = new DataView(bytes.buffer);
  // Magic
  bytes[0] = 0x7f;
  bytes[1] = 0x45;
  bytes[2] = 0x4c;
  bytes[3] = 0x46;
  bytes[4] = 2; // ELF64
  bytes[5] = 1; // Little endian
  bytes[6] = 1; // Version
  view.setUint16(16, 3, true); // ET_DYN (PIE executable)
  view.setUint16(18, 0x3e, true); // EM_X86_64
  view.setUint32(20, 1, true); // EV_CURRENT
  view.setBigUint64(24, BigInt('0x401050'), true); // Entry point
  view.setBigUint64(32, BigInt(64), true); // e_phoff
  view.setBigUint64(40, BigInt(1024), true); // e_shoff
  view.setUint16(52, 64, true); // e_ehsize
  view.setUint16(54, 56, true); // e_phentsize
  view.setUint16(56, 4, true); // e_phnum
  view.setUint16(58, 64, true); // e_shentsize
  view.setUint16(60, 12, true); // e_shnum
  const text = 'rea-sample-elf64\x00/lib64/ld-linux-x86-64.so.2\x00libc.so.6\x00';
  for (let i = 0; i < text.length && 64 + i < bytes.length; i += 1) {
    bytes[64 + i] = text.charCodeAt(i);
  }
  return bytes;
}

// Synthetic ERC-20-style runtime bytecode with real PUSH4 selectors + Solidity CBOR metadata trailer (solc 0.8.24)
export const SAMPLE_EVM_BYTECODE =
  '6080604052600436106100605760003560e01c80' +
  '6306fdde031461006557' + // name()
  '806318160ddd1461009057' + // totalSupply()
  '806370a08231146100b857' + // balanceOf(address)
  '8063a9059cbb146100e057' + // transfer(address,uint256)
  '8063095ea7b31461011057' + // approve(address,uint256)
  '806323b872dd1461014057' + // transferFrom(address,address,uint256)
  '5b600080fd' +
  'f4' + // DELEGATECALL flag example
  'a2646970667358221220' +
  '0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f20' +
  '64736f6c63430008180033';

export const SAMPLE_HAR_CAPTURE = JSON.stringify(
  {
    log: {
      version: '1.2',
      creator: { name: 'REA Workbench Sample', version: '7.1.0' },
      entries: [
        {
          startedDateTime: '2026-12-23T10:15:00.000Z',
          time: 142,
          request: {
            method: 'GET',
            url: 'https://api.example.invalid/v2/profile',
            headers: [{ name: 'Authorization', value: 'Bearer redacted-sample-token' }],
          },
          response: {
            status: 200,
            content: {
              size: 624,
              mimeType: 'application/json',
              text: JSON.stringify({ id: 'usr_901', role: 'researcher', workspaceIds: ['ws_1'] }),
            },
          },
          timings: { dns: 18, connect: 24, ssl: 31, send: 2, wait: 56, receive: 11 },
        },
        {
          startedDateTime: '2026-12-23T10:15:00.110Z',
          time: 218,
          request: {
            method: 'POST',
            url: 'https://api.example.invalid/graphql',
            headers: [
              { name: 'Content-Type', value: 'application/json' },
              { name: 'Cookie', value: 'session=redacted' },
            ],
            postData: {
              text: JSON.stringify({
                operationName: 'FetchEvidenceGraph',
                query: 'query FetchEvidenceGraph($id: ID!) { evidence(id: $id) { id kind } }',
              }),
            },
          },
          response: {
            status: 200,
            content: {
              size: 2840,
              mimeType: 'application/json',
              text: JSON.stringify({ data: { evidence: { id: 'ev_1', kind: 'javascript' } } }),
            },
          },
          timings: { dns: 0, connect: 0, ssl: 0, send: 4, wait: 182, receive: 32 },
        },
        {
          startedDateTime: '2026-12-23T10:15:00.280Z',
          time: 64,
          request: {
            method: 'GET',
            url: 'https://cdn.example.invalid/static/runtime.wasm',
            headers: [],
          },
          response: {
            status: 304,
            content: { size: 0, mimeType: 'application/wasm' },
          },
          timings: { dns: 0, connect: 10, ssl: 12, send: 1, wait: 39, receive: 2 },
        },
        {
          startedDateTime: '2026-12-23T10:15:00.390Z',
          time: 310,
          request: {
            method: 'POST',
            url: 'https://api.example.invalid/v2/export',
            headers: [{ name: 'X-Api-Key', value: 'redacted' }],
          },
          response: {
            status: 429,
            content: {
              size: 98,
              mimeType: 'application/json',
              text: JSON.stringify({ error: 'rate_limit_exceeded', retryAfter: 30 }),
            },
          },
          timings: { dns: 0, connect: 0, ssl: 0, send: 3, wait: 298, receive: 9 },
        },
      ],
    },
  },
  null,
  2,
);

export const SAMPLE_PACKAGE_JSON = JSON.stringify(
  {
    name: 'sample-electron-target',
    version: '1.4.2',
    dependencies: {
      lodash: '4.17.15',
      axios: '0.21.1',
      express: '4.21.2',
      semver: '7.5.4',
    },
    devDependencies: {
      vite: '6.2.0',
    },
  },
  null,
  2,
);
