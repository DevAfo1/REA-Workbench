export type McpAgentId =
  | 'claude-code'
  | 'claude-desktop'
  | 'cursor'
  | 'vscode'
  | 'codex'
  | 'generic';

export type ReaProviderId = 'builtin' | 'ghidra' | 'rizin' | 'wabt' | 'jadx';

export interface McpConfigResult {
  agentLabel: string;
  configPath: string;
  cliCommand: string;
  jsonConfig: string;
  notes: string;
}

export const REA_PACKAGE_VERSION = '7.1.0';

export const MCP_AGENTS: Array<{ id: McpAgentId; label: string; configPath: string }> = [
  { id: 'claude-code', label: 'Claude Code', configPath: '.mcp.json (project) or ~/.claude.json' },
  { id: 'claude-desktop', label: 'Claude Desktop', configPath: 'claude_desktop_config.json' },
  { id: 'cursor', label: 'Cursor', configPath: '.cursor/mcp.json' },
  { id: 'vscode', label: 'VS Code', configPath: '.vscode/mcp.json' },
  { id: 'codex', label: 'Codex CLI', configPath: '~/.codex/config.toml' },
  { id: 'generic', label: 'Generic MCP', configPath: 'mcp.json' },
];

export const FREE_PROVIDERS: Array<{ id: ReaProviderId; label: string; license: string; targets: string }> = [
  { id: 'builtin', label: 'Built-in (JS / WASM / EVM)', license: 'MIT (included)', targets: 'JS, Electron, HAR, SQLite, WASM, EVM' },
  { id: 'ghidra', label: 'Ghidra', license: 'Apache 2.0 (free)', targets: 'ELF, PE, Mach-O, Firmware' },
  { id: 'rizin', label: 'Rizin', license: 'LGPL-3.0 (free)', targets: 'Native binaries & live debugging' },
  { id: 'wabt', label: 'WABT', license: 'Apache 2.0 (free)', targets: 'WebAssembly text disassembly' },
  { id: 'jadx', label: 'JADX', license: 'Apache 2.0 (free)', targets: 'Android APK / DEX decompilation' },
];

export function generateMcpConfig(agent: McpAgentId, provider: ReaProviderId, projectScoped: boolean): McpConfigResult {
  const args = ['-y', `rea-agents@${REA_PACKAGE_VERSION}`, 'mcp'];
  const env: Record<string, string> = {};

  if (provider === 'ghidra') env.GHIDRA_INSTALL_DIR = '/opt/ghidra';
  if (provider === 'rizin') env.REA_RIZIN_PATH = 'rizin';
  if (provider === 'wabt') env.REA_WABT_DIR = '/usr/local/bin';
  if (provider === 'jadx') env.REA_JADX_PATH = 'jadx';

  const entry: Record<string, unknown> = {
    command: 'npx',
    args,
    ...(Object.keys(env).length > 0 ? { env } : {}),
  };

  let jsonConfig = '';
  let cliCommand = `npx -y rea-agents@${REA_PACKAGE_VERSION} setup`;
  let notes = 'Back up your existing client configuration before applying changes, then restart the agent.';

  if (agent === 'vscode') {
    jsonConfig = JSON.stringify({ servers: { rea: { type: 'stdio', ...entry } } }, null, 2);
  } else if (agent === 'codex') {
    const envLines = Object.entries(env)
      .map(([k, v]) => `${k} = "${v}"`)
      .join('\n');
    jsonConfig = `[mcp_servers.rea]\ncommand = "npx"\nargs = ${JSON.stringify(args)}${envLines ? `\n\n[mcp_servers.rea.env]\n${envLines}` : ''}`;
  } else {
    jsonConfig = JSON.stringify({ mcpServers: { rea: entry } }, null, 2);
  }

  if (agent === 'claude-code') {
    cliCommand = projectScoped
      ? `npx -y rea-agents@${REA_PACKAGE_VERSION} mcp add --agent claude-code --no-global`
      : `npx -y rea-agents@${REA_PACKAGE_VERSION} mcp add --agent claude-code`;
    notes = projectScoped
      ? 'Project-scoped registration writes .mcp.json at the current project root.'
      : 'Global registration writes to your user-level Claude Code configuration.';
  } else if (agent === 'generic') {
    cliCommand = `npx -y rea-agents@${REA_PACKAGE_VERSION} --mcp`;
    notes = 'Runs a temporary stdio MCP session without writing any persistent client registration.';
  }

  const meta = MCP_AGENTS.find((a) => a.id === agent) ?? MCP_AGENTS[5];
  return {
    agentLabel: meta.label,
    configPath: meta.configPath,
    cliCommand,
    jsonConfig,
    notes,
  };
}
