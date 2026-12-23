import { useEffect, useState } from 'react';
import {
  Binary,
  BookOpen,
  Code2,
  Cpu,
  Database,
  LayoutGrid,
  Menu,
  Moon,
  Network,
  PackageSearch,
  Sun,
  X,
} from 'lucide-react';
import { loadEvidenceRecords, saveEvidenceRecords } from './lib/evidenceStore';
import type { AiExplanation, EvidenceRecord, HealthResponse, RepoIntelResponse } from './lib/types';
import { OverviewView, type NavSection } from './components/OverviewView';
import { JsAnalyzerView } from './components/JsAnalyzerView';
import { BinaryAnalyzerView } from './components/BinaryAnalyzerView';
import { EvmAnalyzerView } from './components/EvmAnalyzerView';
import { HarAnalyzerView } from './components/HarAnalyzerView';
import { DependencyAuditView } from './components/DependencyAuditView';
import { EvidenceLedgerView } from './components/EvidenceLedgerView';
import { SetupDocsView } from './components/SetupDocsView';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutGrid; group: 'Workspace' | 'Records & Docs' }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid, group: 'Workspace' },
  { id: 'javascript', label: 'JS & Electron', icon: Code2, group: 'Workspace' },
  { id: 'binary', label: 'Binary & WASM', icon: Binary, group: 'Workspace' },
  { id: 'evm', label: 'EVM Bytecode', icon: Cpu, group: 'Workspace' },
  { id: 'har', label: 'HAR Trace', icon: Network, group: 'Workspace' },
  { id: 'dependencies', label: 'Dependency Audit', icon: PackageSearch, group: 'Workspace' },
  { id: 'evidence', label: 'Evidence Ledger', icon: Database, group: 'Records & Docs' },
  { id: 'docs', label: 'Setup & Docs', icon: BookOpen, group: 'Records & Docs' },
];

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  javascript: 'JS & Electron Analyzer',
  binary: 'Binary & WASM Inspector',
  evm: 'EVM Bytecode Decoder',
  har: 'HAR Trace Analyzer',
  dependencies: 'Dependency & CVE Audit',
  evidence: 'Evidence Ledger',
  docs: 'Setup & Deployment Docs',
};

export default function App() {
  const [section, setSection] = useState<NavSection>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return window.localStorage.getItem('rea_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [evidence, setEvidence] = useState<EvidenceRecord[]>(() => loadEvidenceRecords());
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [repoIntel, setRepoIntel] = useState<RepoIntelResponse | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem('rea_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [darkMode]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setHealth(data as HealthResponse);
      })
      .catch(() => {});

    fetch('/api/repo/intel')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setRepoIntel(data as RepoIntelResponse);
      })
      .catch(() => {});
  }, []);

  const handleSaveEvidence = (record: EvidenceRecord) => {
    setEvidence((prev) => {
      const next = [record, ...prev].slice(0, 50);
      saveEvidenceRecords(next);
      return next;
    });
  };

  const handleUpdateEvidenceAi = (id: string, explanation: AiExplanation) => {
    setEvidence((prev) => {
      const next = prev.map((rec) => (rec.id === id ? { ...rec, aiExplanation: explanation } : rec));
      saveEvidenceRecords(next);
      return next;
    });
  };

  const handleDeleteEvidence = (id: string) => {
    setEvidence((prev) => {
      const next = prev.filter((rec) => rec.id !== id);
      saveEvidenceRecords(next);
      return next;
    });
  };

  const handleClearEvidence = () => {
    setEvidence([]);
    saveEvidenceRecords([]);
  };

  const navigate = (next: NavSection) => {
    setSection(next);
    setMobileOpen(false);
  };

  const geminiConfigured = Boolean(health?.services.geminiConfigured);

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#E5E9F0]">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-40 w-[248px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            REA Workbench
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-5">
          {(['Workspace', 'Records & Docs'] as const).map((group) => (
            <div key={group}>
              <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {group}
              </p>
              <div className="space-y-0.5">
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`w-full flex items-center justify-between gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:bg-[#3B82F6]/15 dark:text-[#93C5FD]'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'evidence' && evidence.length > 0 && (
                        <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {evidence.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            morluto/rea · 7.1.0
          </span>
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 md:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">Workspace</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {SECTION_TITLES[section]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate(section === 'docs' ? 'javascript' : 'docs')}
            className="rounded-md bg-slate-900 dark:bg-white px-3.5 py-1.5 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {section === 'docs' ? 'Open Analyzer' : 'Setup & Deploy'}
          </button>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {section === 'overview' && (
            <OverviewView
              repoIntel={repoIntel}
              health={health}
              evidenceCount={evidence.length}
              onNavigate={navigate}
            />
          )}
          {section === 'javascript' && (
            <JsAnalyzerView
              geminiConfigured={geminiConfigured}
              onSaveEvidence={handleSaveEvidence}
              onUpdateEvidenceAi={handleUpdateEvidenceAi}
            />
          )}
          {section === 'binary' && (
            <BinaryAnalyzerView
              geminiConfigured={geminiConfigured}
              onSaveEvidence={handleSaveEvidence}
              onUpdateEvidenceAi={handleUpdateEvidenceAi}
            />
          )}
          {section === 'evm' && (
            <EvmAnalyzerView
              geminiConfigured={geminiConfigured}
              onSaveEvidence={handleSaveEvidence}
              onUpdateEvidenceAi={handleUpdateEvidenceAi}
            />
          )}
          {section === 'har' && (
            <HarAnalyzerView
              geminiConfigured={geminiConfigured}
              onSaveEvidence={handleSaveEvidence}
              onUpdateEvidenceAi={handleUpdateEvidenceAi}
            />
          )}
          {section === 'dependencies' && (
            <DependencyAuditView
              geminiConfigured={geminiConfigured}
              onSaveEvidence={handleSaveEvidence}
              onUpdateEvidenceAi={handleUpdateEvidenceAi}
            />
          )}
          {section === 'evidence' && (
            <EvidenceLedgerView
              records={evidence}
              onDelete={handleDeleteEvidence}
              onClearAll={handleClearEvidence}
            />
          )}
          {section === 'docs' && <SetupDocsView health={health} />}
        </main>

        <footer className="border-t border-slate-200 dark:border-slate-800 px-4 md:px-6 lg:px-8 py-4 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>REA Workbench · Free-tier web interface for morluto/rea (MIT License)</span>
          <div className="flex items-center gap-4">
            <a href="https://github.com/morluto/rea" target="_blank" rel="noreferrer" className="hover:text-slate-900 dark:hover:text-white">
              GitHub
            </a>
            <a href="https://rea.tools" target="_blank" rel="noreferrer" className="hover:text-slate-900 dark:hover:text-white">
              rea.tools
            </a>
            <button type="button" onClick={() => navigate('docs')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Deployment Guide
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
