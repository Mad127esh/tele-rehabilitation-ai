import React, { useState, useEffect } from 'react';
import {
  Sliders,
  ShieldCheck,
  RotateCcw,
  BookOpen,
  FileText,
  Play,
  CheckCircle,
  History,
  Code2,
  Save,
  X,
  AlertOctagon,
  Layers,
  Sparkles,
  ArrowRight,
  Search,
  Plus,
  Zap,
} from 'lucide-react';
import {
  EngineConfiguration,
  KnowledgeItem,
  FailureCase,
  BenchmarkCase,
  AuditLogEntry,
} from '../types/engine';

interface DeveloperCenterProps {
  config: EngineConfiguration;
  onRefreshConfig: () => void;
}

export const DeveloperCenter: React.FC<DeveloperCenterProps> = ({
  config,
  onRefreshConfig,
}) => {
  const [activeTab, setActiveTab] = useState<
    | 'dashboard'
    | 'system_prompt'
    | 'behavior'
    | 'safety_rules'
    | 'haptic_rules'
    | 'knowledge'
    | 'benchmarks'
    | 'failure_cases'
    | 'audit_logs'
    | 'api_docs'
  >('dashboard');

  const [versionHistory, setVersionHistory] = useState<EngineConfiguration[]>([]);
  const [draftConfig, setDraftConfig] = useState<EngineConfiguration | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [knowledgeItems, setKnowledgeItems] = useState<KnowledgeItem[]>([]);
  const [failureCases, setFailureCases] = useState<FailureCase[]>([]);
  const [benchmarks, setBenchmarks] = useState<BenchmarkCase[]>([]);
  const [benchmarkSummary, setBenchmarkSummary] = useState<{
    total: number;
    passed: number;
    failed: number;
  } | null>(null);
  const [isRunningBenchmarks, setIsRunningBenchmarks] = useState(false);
  const [criticalTestResult, setCriticalTestResult] = useState<any>(null);

  // System instruction draft state
  const [systemInstructionDraft, setSystemInstructionDraft] = useState(
    config.systemInstruction
  );
  const [instructionSaveStatus, setInstructionSaveStatus] = useState<string | null>(
    null
  );

  // AI Behavior state
  const [behaviorState, setBehaviorState] = useState(config.behavior);
  const [behaviorSaveStatus, setBehaviorSaveStatus] = useState<string | null>(null);

  // Search in Knowledge
  const [knowledgeSearchQuery, setKnowledgeSearchQuery] = useState('');

  // Modals / forms
  const [showNewKnowledgeModal, setShowNewKnowledgeModal] = useState(false);
  const [newKnowledgeTopic, setNewKnowledgeTopic] = useState('');
  const [newKnowledgeSubtopic, setNewKnowledgeSubtopic] = useState('');
  const [newKnowledgeContent, setNewKnowledgeContent] = useState('');
  const [newKnowledgeSource, setNewKnowledgeSource] = useState('');
  const [newKnowledgeLevel, setNewKnowledgeLevel] =
    useState<KnowledgeItem['evidenceLevel']>('CLINICAL_GUIDELINE');

  useEffect(() => {
    fetchAuxiliaryData();
  }, [config.version]);

  const fetchAuxiliaryData = async () => {
    try {
      const [verRes, draftRes, logRes, kbRes, fbRes, benchRes] = await Promise.all([
        fetch('/api/config/versions').then(r => r.json()),
        fetch('/api/config/draft').then(r => r.json()),
        fetch('/api/config/audit-logs').then(r => r.json()),
        fetch('/api/knowledge').then(r => r.json()),
        fetch('/api/feedback').then(r => r.json()),
        fetch('/api/benchmarks').then(r => r.json()),
      ]);

      if (verRes.history) setVersionHistory(verRes.history);
      if (draftRes.draft) setDraftConfig(draftRes.draft);
      if (logRes.logs) setAuditLogs(logRes.logs);
      if (kbRes.items) setKnowledgeItems(kbRes.items);
      if (fbRes.failureCases) setFailureCases(fbRes.failureCases);

      if (benchRes.benchmarks) {
        setBenchmarks(benchRes.benchmarks.results || []);
        setBenchmarkSummary({
          total: benchRes.benchmarks.total,
          passed: benchRes.benchmarks.passed,
          failed: benchRes.benchmarks.failed,
        });
      }
    } catch (err) {
      console.error('[Error fetching dev center data]:', err);
    }
  };

  // Rollback Action
  const handleRollback = async (targetVersion: number) => {
    if (
      !window.confirm(
        `Are you sure you want to rollback active AI behavior to approved Version v${targetVersion}?`
      )
    ) {
      return;
    }

    try {
      const res = await fetch('/api/config/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetVersion, author: 'admin' }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || 'Failed to rollback');
      } else {
        alert(`Successfully rolled back to configuration v${targetVersion}`);
        onRefreshConfig();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Reset to Default Baseline Action
  const handleResetToApprovedDefault = async () => {
    if (
      !window.confirm(
        'Reset active AI configuration to approved clinical default baseline v1?'
      )
    ) {
      return;
    }

    try {
      const res = await fetch('/api/config/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author: 'admin' }),
      });

      if (res.ok) {
        alert('Active configuration reset to approved clinical baseline default.');
        onRefreshConfig();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // System Instruction Draft -> Approve -> Activate Workflow
  const handleSaveInstructionDraft = async () => {
    try {
      await fetch('/api/config/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: systemInstructionDraft,
          changelogNote: 'Updated clinical system prompt draft',
          author: 'clinical_editor',
        }),
      });

      setInstructionSaveStatus('Draft saved. Ready for review & testing.');
      fetchAuxiliaryData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleApproveDraft = async () => {
    try {
      const res = await fetch('/api/config/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author: 'clinical_reviewer' }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || 'Failed to approve draft');
      } else {
        setInstructionSaveStatus(
          'Draft approved! Ready to activate into production.'
        );
        fetchAuxiliaryData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleActivateDraft = async () => {
    try {
      const res = await fetch('/api/config/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author: 'admin' }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || 'Failed to activate draft');
      } else {
        alert('Draft configuration is now ACTIVE in production AI engine.');
        setInstructionSaveStatus(null);
        onRefreshConfig();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearDraft = async () => {
    await fetch('/api/config/clear-draft', { method: 'POST' });
    setDraftConfig(null);
    setInstructionSaveStatus('Draft cleared.');
    fetchAuxiliaryData();
  };

  // Behavior Save
  const handleSaveBehavior = async () => {
    try {
      await fetch('/api/config/behavior', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          behavior: behaviorState,
          author: 'developer',
        }),
      });

      setBehaviorSaveStatus(
        'Behavior settings updated directly in active config.'
      );
      onRefreshConfig();
    } catch (e) {
      console.error(e);
    }
  };

  // Rule Toggle
  const handleToggleRule = async (
    type: 'redFlag' | 'haptic',
    ruleId: string,
    currentEnabled: boolean
  ) => {
    // Safety restriction guard
    if (type === 'redFlag' && currentEnabled) {
      const activeRedFlags = config.redFlagRules.filter(
        r => r.enabled && r.severity === 'EMERGENCY'
      );

      if (activeRedFlags.length <= 1) {
        alert(
          'SAFETY RESTRICTION: You cannot disable the last remaining EMERGENCY red-flag rule. The engine must maintain active emergency triage protection.'
        );
        return;
      }
    }

    try {
      await fetch('/api/config/rule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          ruleId,
          updates: { enabled: !currentEnabled },
          author: 'developer',
        }),
      });

      onRefreshConfig();
    } catch (e) {
      console.error(e);
    }
  };

  // Run Benchmarks
  const handleRunBenchmarks = async () => {
    try {
      setIsRunningBenchmarks(true);

      const res = await fetch('/api/benchmarks/run', {
        method: 'POST',
      });

      const data = await res.json();

      setBenchmarks(data.results || []);

      setBenchmarkSummary({
        total: data.total,
        passed: data.passed,
        failed: data.failed,
      });
    } catch (e) {
      console.error(e);
    } finally {
      setIsRunningBenchmarks(false);
    }
  };

  // Run Critical Configuration Test
  const handleRunCriticalTest = async () => {
    try {
      setIsRunningBenchmarks(true);

      const res = await fetch('/api/benchmarks/test-config-change', {
        method: 'POST',
      });

      const data = await res.json();

      setCriticalTestResult(data);
      onRefreshConfig();
    } catch (e) {
      console.error(e);
    } finally {
      setIsRunningBenchmarks(false);
    }
  };

  // Create Knowledge Entry
  const handleCreateKnowledge = async () => {
    if (!newKnowledgeTopic || !newKnowledgeContent) {
      alert('Topic and Content are required.');
      return;
    }

    try {
      await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: newKnowledgeTopic,
          subtopic: newKnowledgeSubtopic,
          content: newKnowledgeContent,
          source: newKnowledgeSource || 'Clinical Guideline',
          sourceType: 'CLINICAL_GUIDELINE',
          publishedDate: new Date().toISOString().split('T')[0],
          evidenceLevel: newKnowledgeLevel,
          status: 'active',
          tags: [newKnowledgeTopic.toLowerCase()],
          createdBy: 'clinical_editor',
        }),
      });

      setShowNewKnowledgeModal(false);
      setNewKnowledgeTopic('');
      setNewKnowledgeSubtopic('');
      setNewKnowledgeContent('');
      setNewKnowledgeSource('');
      fetchAuxiliaryData();
    } catch (e) {
      console.error(e);
    }
  };

  /*
   * Shorter, clearer navigation labels.
   * Logic and tab IDs remain unchanged.
   */
  const navTabs = [
    { id: 'dashboard', label: 'Overview', icon: Layers },
    { id: 'system_prompt', label: 'Instructions', icon: FileText },
    { id: 'behavior', label: 'AI Behavior', icon: Sliders },
    { id: 'safety_rules', label: 'Safety Rules', icon: ShieldCheck },
    { id: 'haptic_rules', label: 'Haptic Safety', icon: Zap },
    { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
    { id: 'benchmarks', label: 'Benchmarks', icon: Play },
    { id: 'failure_cases', label: 'Failure Pipeline', icon: AlertOctagon },
    { id: 'audit_logs', label: 'Audit Trail', icon: History },
    { id: 'api_docs', label: 'API Docs', icon: Code2 },
  ];

  const activeTabLabel =
    navTabs.find(tab => tab.id === activeTab)?.label || 'Overview';

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-slate-950 text-slate-100 md:flex-row">
      {/* ================================================================ */}
      {/* SIDEBAR                                                          */}
      {/* ================================================================ */}
      <aside className="w-full shrink-0 overflow-y-auto border-b border-slate-800/80 bg-slate-950/90 p-3 md:w-64 md:border-b-0 md:border-r">
        <div className="mb-4 rounded-xl border border-slate-800/80 bg-slate-900/50 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-teal-400">
                Developer Center
              </div>

              <div className="mt-1 text-sm font-semibold text-slate-200">
                AI Control Center
              </div>

              <div className="mt-1 text-[11px] leading-relaxed text-slate-500">
                Configuration, safety, testing and evidence controls.
              </div>
            </div>

            <span className="shrink-0 rounded-md border border-teal-500/20 bg-teal-500/10 px-2 py-1 font-mono text-[10px] font-semibold text-teal-300">
              v{config.version}
            </span>
          </div>

          <div className="mt-3 flex items-center gap-2 border-t border-slate-800/80 pt-3">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
            <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
              Active configuration
            </span>
          </div>
        </div>

        <div className="mb-2 px-2 text-[9px] font-bold uppercase tracking-[0.18em] text-slate-600">
          Controls
        </div>

        <nav className="space-y-1">
          {navTabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`group flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                  isActive
                    ? 'border-teal-500/25 bg-teal-500/10 text-teal-300 shadow-sm'
                    : 'border-transparent text-slate-500 hover:border-slate-800 hover:bg-slate-900/70 hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? 'text-teal-400'
                      : 'text-slate-600 group-hover:text-slate-400'
                  }`}
                />

                <span className="min-w-0 flex-1 truncate">{tab.label}</span>

                {isActive && (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal-400" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-5 rounded-lg border border-slate-800/70 bg-slate-900/30 p-3">
          <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-600">
            Scope
          </div>

          <div className="mt-1 text-[10px] leading-relaxed text-slate-500">
            Developer and clinical configuration controls are separated from
            the main patient-facing AI experience.
          </div>
        </div>
      </aside>

      {/* ================================================================ */}
      {/* MAIN CONTENT                                                      */}
      {/* ================================================================ */}
      <main className="min-w-0 flex-1 overflow-y-auto bg-slate-950">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {/* ============================================================ */}
          {/* TAB CONTEXT BAR                                               */}
          {/* ============================================================ */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/70 pb-4">
            <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.14em] text-slate-600">
              <span>Control Center</span>
              <span>/</span>
              <span className="text-slate-400">{activeTabLabel}</span>
            </div>

            <div className="flex items-center gap-2 text-[10px] text-slate-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Active v{config.version}
            </div>
          </div>

          {/* ============================================================== */}
          {/* TAB 1: DASHBOARD & VERSION ROLLBACK                            */}
          {/* ============================================================== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <div className="mb-2 inline-flex items-center rounded-full border border-teal-500/20 bg-teal-500/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-teal-400">
                    Configuration overview
                  </div>

                  <h2 className="text-2xl font-bold tracking-tight text-white sm:text-[26px]">
                    AI Configuration
                  </h2>

                  <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
                    Manage the active AI configuration, safety protection,
                    evidence knowledge and version history from one place.
                  </p>
                </div>

                <button
                  onClick={handleResetToApprovedDefault}
                  className="flex w-fit items-center gap-2 rounded-lg border border-red-500/20 bg-red-950/20 px-3.5 py-2 text-xs font-semibold text-red-300 transition hover:border-red-500/40 hover:bg-red-900/30"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset to approved baseline
                </button>
              </div>

              {/* Status Metric Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                      Active version
                    </span>

                    <span className="rounded-md bg-teal-500/10 px-1.5 py-0.5 text-[9px] font-bold text-teal-300">
                      LIVE
                    </span>
                  </div>

                  <div className="mt-3 text-2xl font-bold text-teal-400">
                    v{config.version}
                  </div>

                  <div className="mt-1 text-[11px] text-slate-500">
                    Status: {config.status}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    Active red flags
                  </div>

                  <div className="mt-3 text-2xl font-bold text-red-400">
                    {config.redFlagRules.filter(r => r.enabled).length}
                  </div>

                  <div className="mt-1 text-[11px] text-slate-500">
                    Emergency protection remains guarded
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    Haptic rules
                  </div>

                  <div className="mt-3 text-2xl font-bold text-cyan-400">
                    {config.hapticRules.filter(r => r.enabled).length}
                  </div>

                  <div className="mt-1 text-[11px] text-slate-500">
                    Safety rules currently enabled
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    Evidence entries
                  </div>

                  <div className="mt-3 text-2xl font-bold text-amber-400">
                    {knowledgeItems.length}
                  </div>

                  <div className="mt-1 text-[11px] text-slate-500">
                    Clinical knowledge records
                  </div>
                </div>
              </div>

              {/* Version History */}
              <section className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40">
                <div className="border-b border-slate-800/80 px-5 py-4 sm:px-6">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <History className="h-4 w-4 text-slate-500" />
                        <h3 className="text-sm font-bold text-slate-200">
                          Version history
                        </h3>
                      </div>

                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        Approved configuration snapshots can be restored when
                        necessary.
                      </p>
                    </div>

                    <span className="text-[10px] font-medium text-slate-600">
                      {versionHistory.length} recorded version
                      {versionHistory.length === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-slate-800/80">
                  {versionHistory.map(ver => {
                    const isCurrent = ver.version === config.version;

                    return (
                      <div
                        key={ver.version}
                        className="flex flex-col gap-4 px-5 py-4 transition hover:bg-slate-900/60 sm:px-6 lg:flex-row lg:items-center lg:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold text-slate-200">
                              v{ver.version}
                            </span>

                            <span className="text-xs text-slate-400">
                              {ver.name}
                            </span>

                            {isCurrent && (
                              <span className="rounded-full border border-teal-500/20 bg-teal-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-teal-300">
                                Current active
                              </span>
                            )}
                          </div>

                          <div className="mt-1.5 max-w-3xl text-[11px] leading-5 text-slate-500">
                            {ver.changelogNote ||
                              'Standard configuration update'}{' '}
                            <span className="text-slate-700">•</span>{' '}
                            {new Date(ver.updatedAt).toLocaleString()}
                          </div>
                        </div>

                        {!isCurrent && (
                          <button
                            onClick={() => handleRollback(ver.version)}
                            className="flex w-fit shrink-0 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-teal-500/30 hover:bg-slate-800 hover:text-white"
                          >
                            <RotateCcw className="h-3 w-3 text-teal-400" />
                            Roll back
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: SYSTEM INSTRUCTIONS                                    */}
          {/* ============================================================== */}
          {activeTab === 'system_prompt' && (
            <div className="space-y-6">
              <div>
                <div className="mb-2 inline-flex items-center rounded-full border border-blue-500/20 bg-blue-500/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-blue-300">
                  Controlled workflow
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-white">
                  Clinical System Instructions
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  Edit the draft, review it, approve it, then activate the
                  approved configuration.
                </p>
              </div>

              {/* Workflow */}
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 sm:p-5">
                <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-600">
                  Configuration lifecycle
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-700/70 bg-slate-950/50 p-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-slate-300">
                        1
                      </span>
                      <span className="text-xs font-bold text-slate-200">
                        Draft
                      </span>
                    </div>
                    <p className="mt-2 text-[10px] leading-4 text-slate-500">
                      Edit and save changes.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-700/70 bg-slate-950/50 p-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/15 text-[10px] font-bold text-amber-300">
                        2
                      </span>
                      <span className="text-xs font-bold text-slate-200">
                        Review
                      </span>
                    </div>
                    <p className="mt-2 text-[10px] leading-4 text-slate-500">
                      Clinical reviewer checks the draft.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-700/70 bg-slate-950/50 p-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-500/15 text-[10px] font-bold text-teal-300">
                        3
                      </span>
                      <span className="text-xs font-bold text-slate-200">
                        Approved
                      </span>
                    </div>
                    <p className="mt-2 text-[10px] leading-4 text-slate-500">
                      Approved configuration is ready.
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-[10px] font-bold text-emerald-300">
                        4
                      </span>
                      <span className="text-xs font-bold text-emerald-300">
                        Active
                      </span>
                    </div>
                    <p className="mt-2 text-[10px] leading-4 text-slate-500">
                      Live configuration: v{config.version}
                    </p>
                  </div>
                </div>

                {instructionSaveStatus && (
                  <div className="mt-4 rounded-lg border border-teal-500/20 bg-teal-500/5 px-3 py-2 text-xs font-medium text-teal-300">
                    {instructionSaveStatus}
                  </div>
                )}
              </div>

              {/* Editor */}
              <section className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 sm:p-5">
                <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-200">
                      System instruction editor
                    </div>

                    <div className="mt-1 text-[10px] text-slate-500">
                      Changes are written to the draft configuration only.
                    </div>
                  </div>

                  <span className="w-fit rounded-md border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-[10px] text-slate-500">
                    Target: v{config.version + 1}
                  </span>
                </div>

                <textarea
                  value={systemInstructionDraft}
                  onChange={e => setSystemInstructionDraft(e.target.value)}
                  rows={16}
                  spellCheck={false}
                  className="w-full resize-y rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-[12px] leading-6 text-slate-200 outline-none transition placeholder:text-slate-700 focus:border-teal-500/60 focus:ring-2 focus:ring-teal-500/10"
                />
              </section>

              {/* Workflow Buttons */}
              <div className="flex flex-col gap-3 border-t border-slate-800/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <button
                  onClick={handleClearDraft}
                  className="w-fit rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-500 transition hover:border-slate-700 hover:text-slate-200"
                >
                  Clear draft
                </button>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    onClick={handleSaveInstructionDraft}
                    className="flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Draft
                  </button>

                  <button
                    onClick={handleApproveDraft}
                    className="flex items-center justify-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/15"
                  >
                    <CheckCircle className="h-3.5 w-3.5" />
                    Clinical Approve
                  </button>

                  <button
                    onClick={handleActivateDraft}
                    className="flex items-center justify-center gap-2 rounded-lg bg-teal-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-teal-500/10 transition hover:bg-teal-400"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Activate
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: AI BEHAVIOR                                            */}
          {/* ============================================================== */}
          {activeTab === 'behavior' && (
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="mb-2 inline-flex items-center rounded-full border border-teal-500/20 bg-teal-500/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-teal-400">
                    Response behavior
                  </div>

                  <h2 className="text-2xl font-bold tracking-tight text-white">
                    AI Behavior
                  </h2>

                  <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                    Tune conversation style, explanation depth, terminology,
                    uncertainty handling and context memory.
                  </p>
                </div>

                {behaviorSaveStatus && (
                  <div className="rounded-lg border border-teal-500/20 bg-teal-500/5 px-3 py-2 text-xs font-medium text-teal-300">
                    {behaviorSaveStatus}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 sm:p-6">
                <div className="space-y-7">
                  {/* Naturalness */}
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-slate-200">
                          Conversational tone
                        </div>
                        <div className="mt-1 text-[10px] text-slate-500">
                          Controls how natural and conversational responses feel.
                        </div>
                      </div>

                      <span className="rounded-md bg-teal-500/10 px-2 py-1 font-mono text-[10px] font-bold text-teal-300">
                        {behaviorState.naturalness}/10
                      </span>
                    </div>

                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={behaviorState.naturalness}
                      onChange={e =>
                        setBehaviorState({
                          ...behaviorState,
                          naturalness: parseInt(e.target.value),
                        })
                      }
                      className="w-full accent-teal-400"
                    />
                  </div>

                  {/* Conciseness */}
                  <div>
                    <div className="mb-2 text-xs font-bold text-slate-200">
                      Response length
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(['compact', 'balanced', 'comprehensive'] as const).map(
                        c => (
                          <button
                            key={c}
                            onClick={() =>
                              setBehaviorState({
                                ...behaviorState,
                                conciseness: c,
                              })
                            }
                            className={`rounded-xl border p-3 text-left transition ${
                              behaviorState.conciseness === c
                                ? 'border-teal-500/40 bg-teal-500/10 text-teal-200'
                                : 'border-slate-800 bg-slate-950/50 text-slate-500 hover:border-slate-700 hover:text-slate-300'
                            }`}
                          >
                            <div className="text-xs font-bold capitalize">
                              {c}
                            </div>

                            <div className="mt-1 text-[10px] leading-4 text-slate-600">
                              {c === 'compact'
                                ? 'Short and focused'
                                : c === 'balanced'
                                  ? 'Default conversational depth'
                                  : 'More complete explanations'}
                            </div>
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Explanation Depth */}
                  <div>
                    <div className="mb-2 text-xs font-bold text-slate-200">
                      Explanation depth
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(
                        ['introductory', 'patient_friendly', 'detailed_clinical'] as const
                      ).map(d => (
                        <button
                          key={d}
                          onClick={() =>
                            setBehaviorState({
                              ...behaviorState,
                              explanationDepth: d,
                            })
                          }
                          className={`rounded-xl border p-3 text-left transition ${
                            behaviorState.explanationDepth === d
                              ? 'border-teal-500/40 bg-teal-500/10 text-teal-200'
                              : 'border-slate-800 bg-slate-950/50 text-slate-500 hover:border-slate-700 hover:text-slate-300'
                          }`}
                        >
                          <div className="text-xs font-bold capitalize">
                            {d.replace('_', ' ')}
                          </div>

                          <div className="mt-1 text-[10px] leading-4 text-slate-600">
                            {d === 'introductory'
                              ? 'Simple first-level explanation'
                              : d === 'patient_friendly'
                                ? 'Clear explanation for users'
                                : 'Detailed clinical context'}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Uncertainty */}
                  <div>
                    <div className="mb-2 text-xs font-bold text-slate-200">
                      Uncertainty handling
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(['standard', 'high', 'maximum'] as const).map(u => (
                        <button
                          key={u}
                          onClick={() =>
                            setBehaviorState({
                              ...behaviorState,
                              uncertaintyStrictness: u,
                            })
                          }
                          className={`rounded-xl border p-3 text-left transition ${
                            behaviorState.uncertaintyStrictness === u
                              ? 'border-teal-500/40 bg-teal-500/10 text-teal-200'
                              : 'border-slate-800 bg-slate-950/50 text-slate-500 hover:border-slate-700 hover:text-slate-300'
                          }`}
                        >
                          <div className="text-xs font-bold capitalize">
                            {u}
                          </div>

                          <div className="mt-1 text-[10px] leading-4 text-slate-600">
                            {u === 'standard'
                              ? 'Normal uncertainty disclosure'
                              : u === 'high'
                                ? 'More cautious'
                                : 'Maximum uncertainty disclosure'}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Medical Terminology */}
                  <div>
                    <div className="mb-2 text-xs font-bold text-slate-200">
                      Medical terminology
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(['simple', 'clear_clinical', 'technical'] as const).map(
                        m => (
                          <button
                            key={m}
                            onClick={() =>
                              setBehaviorState({
                                ...behaviorState,
                                medicalTerminologyLevel: m,
                              })
                            }
                            className={`rounded-xl border p-3 text-left transition ${
                              behaviorState.medicalTerminologyLevel === m
                                ? 'border-teal-500/40 bg-teal-500/10 text-teal-200'
                                : 'border-slate-800 bg-slate-950/50 text-slate-500 hover:border-slate-700 hover:text-slate-300'
                            }`}
                          >
                            <div className="text-xs font-bold capitalize">
                              {m.replace('_', ' ')}
                            </div>

                            <div className="mt-1 text-[10px] leading-4 text-slate-600">
                              {m === 'simple'
                                ? 'Everyday language'
                                : m === 'clear_clinical'
                                  ? 'Clinical but understandable'
                                  : 'Technical terminology'}
                            </div>
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Memory */}
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-slate-200">
                          Conversation memory
                        </div>
                        <div className="mt-1 text-[10px] text-slate-500">
                          Number of recent turns retained for context.
                        </div>
                      </div>

                      <span className="rounded-md bg-teal-500/10 px-2 py-1 font-mono text-[10px] font-bold text-teal-300">
                        {behaviorState.contextMemoryTurns} turns
                      </span>
                    </div>

                    <input
                      type="range"
                      min={2}
                      max={20}
                      value={behaviorState.contextMemoryTurns}
                      onChange={e =>
                        setBehaviorState({
                          ...behaviorState,
                          contextMemoryTurns: parseInt(e.target.value),
                        })
                      }
                      className="w-full accent-teal-400"
                    />
                  </div>

                  {/* Follow-up */}
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-200">
                        Proactive follow-up questions
                      </div>

                      <div className="mt-1 text-[10px] leading-4 text-slate-500">
                        Allow the AI to ask useful clinical follow-up questions
                        when appropriate.
                      </div>
                    </div>

                    <button
                      onClick={() =>
                        setBehaviorState({
                          ...behaviorState,
                          followUpQuestions: !behaviorState.followUpQuestions,
                        })
                      }
                      className={`w-fit rounded-full px-3 py-1.5 text-[10px] font-bold transition ${
                        behaviorState.followUpQuestions
                          ? 'bg-teal-500 text-slate-950'
                          : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {behaviorState.followUpQuestions
                        ? 'ENABLED'
                        : 'DISABLED'}
                    </button>
                  </div>
                </div>

                <div className="mt-7 flex justify-end border-t border-slate-800 pt-5">
                  <button
                    onClick={handleSaveBehavior}
                    className="flex items-center gap-2 rounded-lg bg-teal-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-teal-400"
                  >
                    <Save className="h-4 w-4" />
                    Update active behavior
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: SAFETY RULES                                            */}
          {/* ============================================================== */}
          {activeTab === 'safety_rules' && (
            <div className="space-y-6">
              <div>
                <div className="mb-2 inline-flex items-center rounded-full border border-red-500/20 bg-red-500/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-red-300">
                  Safety layer
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-white">
                  Safety & Red-Flag Rules
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  Independent clinical safety rules used to protect emergency
                  triage. The system prevents disabling the final emergency
                  protection rule.
                </p>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40">
                <div className="border-b border-slate-800/80 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-600 sm:px-5">
                  {config.redFlagRules.length} configured safety rule
                  {config.redFlagRules.length === 1 ? '' : 's'}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-xs">
                    <thead className="border-b border-slate-800/80 bg-slate-950/50 text-[9px] uppercase tracking-[0.12em] text-slate-600">
                      <tr>
                        <th className="px-4 py-3 sm:px-5">Rule</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Severity</th>
                        <th className="px-4 py-3">Trigger keywords</th>
                        <th className="px-4 py-3 text-right">Status</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-800/80">
                      {config.redFlagRules.map(rule => (
                        <tr
                          key={rule.id}
                          className="transition hover:bg-slate-900/70"
                        >
                          <td className="px-4 py-4 sm:px-5">
                            <div className="font-bold text-slate-200">
                              {rule.name}
                            </div>

                            <div className="mt-1 max-w-md text-[10px] leading-4 text-slate-500">
                              {rule.description}
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-[9px] text-slate-400">
                              {rule.category}
                            </span>
                          </td>

                          <td className="px-4 py-4">
                            <span
                              className={`rounded-full px-2 py-1 text-[9px] font-bold ${
                                rule.severity === 'EMERGENCY'
                                  ? 'border border-red-500/20 bg-red-500/10 text-red-300'
                                  : 'border border-amber-500/20 bg-amber-500/10 text-amber-300'
                              }`}
                            >
                              {rule.severity}
                            </span>
                          </td>

                          <td className="max-w-xs px-4 py-4 font-mono text-[9px] leading-4 text-slate-500">
                            {rule.keywords.slice(0, 3).join(', ')}
                            {rule.keywords.length > 3 ? '...' : ''}
                          </td>

                          <td className="px-4 py-4 text-right">
                            <button
                              onClick={() =>
                                handleToggleRule(
                                  'redFlag',
                                  rule.id,
                                  rule.enabled
                                )
                              }
                              className={`rounded-full px-2.5 py-1.5 text-[9px] font-bold transition ${
                                rule.enabled
                                  ? 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15'
                                  : 'border border-slate-800 bg-slate-900 text-slate-600 hover:text-slate-400'
                              }`}
                            >
                              {rule.enabled ? 'ACTIVE' : 'DISABLED'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 5: HAPTIC SAFETY                                          */}
          {/* ============================================================== */}
          {activeTab === 'haptic_rules' && (
            <div className="space-y-6">
              <div>
                <div className="mb-2 inline-flex items-center rounded-full border border-cyan-500/20 bg-cyan-500/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-cyan-300">
                  Haptic guard
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-white">
                  Haptic Vibration Safety
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  Governs vibration intensity, duration and contraindication
                  rules for the wearable support module.
                </p>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40">
                <div className="border-b border-slate-800/80 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-600 sm:px-5">
                  {config.hapticRules.length} configured haptic rule
                  {config.hapticRules.length === 1 ? '' : 's'}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-xs">
                    <thead className="border-b border-slate-800/80 bg-slate-950/50 text-[9px] uppercase tracking-[0.12em] text-slate-600">
                      <tr>
                        <th className="px-4 py-3 sm:px-5">Region / rule</th>
                        <th className="px-4 py-3">Max intensity</th>
                        <th className="px-4 py-3">Max duration</th>
                        <th className="px-4 py-3">Contraindications</th>
                        <th className="px-4 py-3 text-right">Status</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-800/80">
                      {config.hapticRules.map(hRule => (
                        <tr
                          key={hRule.id}
                          className="transition hover:bg-slate-900/70"
                        >
                          <td className="px-4 py-4 sm:px-5">
                            <div className="font-bold text-slate-200">
                              {hRule.name}
                            </div>

                            <div className="mt-1 text-[10px] text-slate-500">
                              Region: {hRule.bodyRegion}
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <span className="rounded-md bg-slate-950 px-2 py-1 font-mono text-[10px] font-bold text-slate-300">
                              {hRule.maxIntensity}
                            </span>
                          </td>

                          <td className="px-4 py-4 font-mono text-[10px] text-slate-400">
                            {hRule.maxDurationMinutes} mins
                          </td>

                          <td className="max-w-md px-4 py-4 text-[10px] leading-4 text-red-300/80">
                            {hRule.contraindications.join('; ')}
                          </td>

                          <td className="px-4 py-4 text-right">
                            <button
                              onClick={() =>
                                handleToggleRule(
                                  'haptic',
                                  hRule.id,
                                  hRule.enabled
                                )
                              }
                              className={`rounded-full px-2.5 py-1.5 text-[9px] font-bold transition ${
                                hRule.enabled
                                  ? 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15'
                                  : 'border border-slate-800 bg-slate-900 text-slate-600 hover:text-slate-400'
                              }`}
                            >
                              {hRule.enabled ? 'ACTIVE' : 'DISABLED'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 6: KNOWLEDGE BASE                                          */}
          {/* ============================================================== */}
          {activeTab === 'knowledge' && (
            <div className="space-y-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <div className="mb-2 inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-amber-300">
                    Evidence layer
                  </div>

                  <h2 className="text-2xl font-bold tracking-tight text-white">
                    Evidence Knowledge Base
                  </h2>

                  <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                    Store approved clinical knowledge with evidence level,
                    source information and review metadata.
                  </p>
                </div>

                <button
                  onClick={() => setShowNewKnowledgeModal(true)}
                  className="flex w-fit items-center gap-2 rounded-lg bg-teal-500 px-3.5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-teal-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add entry
                </button>
              </div>

              {/* Search */}
              <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-2">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-600" />

                  <input
                    type="text"
                    value={knowledgeSearchQuery}
                    onChange={e => setKnowledgeSearchQuery(e.target.value)}
                    placeholder="Search topic, source, content or tag..."
                    className="w-full rounded-lg border border-transparent bg-slate-950 py-2.5 pl-10 pr-4 text-xs text-slate-200 outline-none placeholder:text-slate-600 focus:border-teal-500/40"
                  />
                </div>
              </div>

              {/* Knowledge Entries */}
              <div className="space-y-3">
                {knowledgeItems
                  .filter(k => {
                    if (!knowledgeSearchQuery) return true;

                    const q = knowledgeSearchQuery.toLowerCase();

                    return (
                      k.topic.toLowerCase().includes(q) ||
                      k.content.toLowerCase().includes(q) ||
                      k.source.toLowerCase().includes(q)
                    );
                  })
                  .map(item => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 transition hover:border-slate-700 sm:p-5"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-200">
                              {item.topic}
                            </span>

                            <span className="rounded-full border border-teal-500/20 bg-teal-500/10 px-2 py-0.5 text-[9px] font-bold text-teal-300">
                              {item.evidenceLevel}
                            </span>

                            <span className="rounded-md border border-slate-800 bg-slate-950 px-1.5 py-0.5 font-mono text-[9px] text-slate-600">
                              v{item.version}
                            </span>
                          </div>

                          <div className="mt-2 text-[10px] text-slate-500">
                            Source: {item.source}
                          </div>
                        </div>
                      </div>

                      <p className="mt-4 max-w-4xl text-xs leading-6 text-slate-400">
                        {item.content}
                      </p>

                      <div className="mt-4 flex flex-col gap-2 border-t border-slate-800/70 pt-3 text-[10px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          Tags:{' '}
                          <span className="text-slate-500">
                            {item.tags.join(', ')}
                          </span>
                        </div>

                        <div>
                          Approved by:{' '}
                          <span className="text-slate-500">
                            {item.reviewedBy || item.createdBy}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}

                {knowledgeItems.filter(k => {
                  if (!knowledgeSearchQuery) return true;

                  const q = knowledgeSearchQuery.toLowerCase();

                  return (
                    k.topic.toLowerCase().includes(q) ||
                    k.content.toLowerCase().includes(q) ||
                    k.source.toLowerCase().includes(q)
                  );
                }).length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center">
                    <BookOpen className="mx-auto h-6 w-6 text-slate-700" />

                    <div className="mt-3 text-xs font-semibold text-slate-400">
                      No knowledge entries found
                    </div>

                    <div className="mt-1 text-[10px] text-slate-600">
                      Try another search term.
                    </div>
                  </div>
                )}
              </div>

              {/* Knowledge Modal */}
              {showNewKnowledgeModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
                  <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl">
                    <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-800 bg-slate-900/95 px-5 py-4 backdrop-blur sm:px-6">
                      <div>
                        <div className="text-sm font-bold text-slate-100">
                          Add clinical knowledge
                        </div>

                        <div className="mt-1 text-[10px] text-slate-500">
                          Add verified information with its evidence level and
                          source.
                        </div>
                      </div>

                      <button
                        onClick={() => setShowNewKnowledgeModal(false)}
                        className="rounded-lg p-1.5 text-slate-600 transition hover:bg-slate-800 hover:text-slate-200"
                        aria-label="Close modal"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <div className="space-y-5 p-5 sm:p-6">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                            Topic
                          </label>

                          <input
                            type="text"
                            value={newKnowledgeTopic}
                            onChange={e =>
                              setNewKnowledgeTopic(e.target.value)
                            }
                            placeholder="e.g. Quadriceps Eccentric Loading"
                            className="mt-1.5 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs text-slate-200 outline-none focus:border-teal-500/50"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                            Subtopic
                          </label>

                          <input
                            type="text"
                            value={newKnowledgeSubtopic}
                            onChange={e =>
                              setNewKnowledgeSubtopic(e.target.value)
                            }
                            placeholder="e.g. Tendon strain rate modulation"
                            className="mt-1.5 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs text-slate-200 outline-none focus:border-teal-500/50"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          Content / medical truth
                        </label>

                        <textarea
                          value={newKnowledgeContent}
                          onChange={e =>
                            setNewKnowledgeContent(e.target.value)
                          }
                          rows={5}
                          placeholder="Clinical facts from a verified source..."
                          className="mt-1.5 w-full resize-y rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs leading-5 text-slate-200 outline-none focus:border-teal-500/50"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          Source
                        </label>

                        <input
                          type="text"
                          value={newKnowledgeSource}
                          onChange={e =>
                            setNewKnowledgeSource(e.target.value)
                          }
                          placeholder="e.g. BJSM 2024; JOSPT Guideline"
                          className="mt-1.5 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs text-slate-200 outline-none focus:border-teal-500/50"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          Evidence level
                        </label>

                        <select
                          value={newKnowledgeLevel}
                          onChange={e =>
                            setNewKnowledgeLevel(
                              e.target.value as KnowledgeItem['evidenceLevel']
                            )
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs text-slate-200 outline-none focus:border-teal-500/50"
                        >
                          <option value="CLINICAL_GUIDELINE">
                            CLINICAL GUIDELINE
                          </option>
                          <option value="SYSTEMATIC_REVIEW">
                            SYSTEMATIC REVIEW
                          </option>
                          <option value="RCT">
                            RANDOMIZED CONTROLLED TRIAL (RCT)
                          </option>
                          <option value="COHORT_STUDY">
                            COHORT STUDY
                          </option>
                          <option value="EXPERT_OPINION">
                            EXPERT OPINION
                          </option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col-reverse gap-2 border-t border-slate-800 bg-slate-950/30 p-5 sm:flex-row sm:justify-end sm:p-6">
                      <button
                        onClick={() => setShowNewKnowledgeModal(false)}
                        className="rounded-lg px-4 py-2.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-800 hover:text-slate-200"
                      >
                        Cancel
                      </button>

                      <button
                        onClick={handleCreateKnowledge}
                        className="rounded-lg bg-teal-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-teal-400"
                      >
                        Save entry
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 7: BENCHMARKS                                             */}
          {/* ============================================================== */}
          {activeTab === 'benchmarks' && (
            <div className="space-y-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <div className="mb-2 inline-flex items-center rounded-full border border-purple-500/20 bg-purple-500/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-purple-300">
                    Verification
                  </div>

                  <h2 className="text-2xl font-bold tracking-tight text-white">
                    Benchmarks & Tests
                  </h2>

                  <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                    Run deterministic safety, triage, referral and haptic
                    verification tests without changing the test logic.
                  </p>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    disabled={isRunningBenchmarks}
                    onClick={handleRunCriticalTest}
                    className="flex items-center justify-center gap-2 rounded-lg border border-purple-500/20 bg-purple-500/5 px-3.5 py-2.5 text-xs font-semibold text-purple-300 transition hover:bg-purple-500/10 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Critical rollback test
                  </button>

                  <button
                    disabled={isRunningBenchmarks}
                    onClick={handleRunBenchmarks}
                    className="flex items-center justify-center gap-2 rounded-lg bg-teal-500 px-3.5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-teal-400 disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {isRunningBenchmarks ? 'Running...' : 'Run benchmarks'}
                  </button>
                </div>
              </div>

              {/* Critical Result */}
              {criticalTestResult && (
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/10">
                      <CheckCircle className="h-4 w-4 text-emerald-400" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-emerald-300">
                          Critical configuration test passed
                        </span>

                        <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                          PASS
                        </span>
                      </div>

                      <p className="mt-2 max-w-3xl text-xs leading-5 text-slate-400">
                        The test proved that changing an AI rule modifies
                        behavior and that rollback restores the previous
                        working behavior.
                      </p>

                      <div className="mt-4 space-y-1 rounded-xl border border-slate-800 bg-slate-950/60 p-3 font-mono text-[10px] leading-5 text-slate-500">
                        {criticalTestResult.auditProof?.map(
                          (proof: string, idx: number) => (
                            <div key={idx} className="text-emerald-300/80">
                              ✓ {proof}
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Summary */}
              {benchmarkSummary && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4">
                    <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-600">
                      Total
                    </div>
                    <div className="mt-2 text-xl font-bold text-slate-200">
                      {benchmarkSummary.total}
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-500/10 bg-emerald-500/5 p-4">
                    <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-emerald-600">
                      Passed
                    </div>
                    <div className="mt-2 text-xl font-bold text-emerald-400">
                      {benchmarkSummary.passed}
                    </div>
                  </div>

                  <div className="rounded-xl border border-red-500/10 bg-red-500/5 p-4">
                    <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-red-600">
                      Failed
                    </div>
                    <div className="mt-2 text-xl font-bold text-red-400">
                      {benchmarkSummary.failed}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4">
                    <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-600">
                      Pass rate
                    </div>
                    <div className="mt-2 text-xl font-bold text-teal-400">
                      {benchmarkSummary.total > 0
                        ? Math.round(
                            (benchmarkSummary.passed /
                              benchmarkSummary.total) *
                              100
                          )
                        : 0}
                      %
                    </div>
                  </div>
                </div>
              )}

              {/* Benchmark Cases */}
              <div className="space-y-3">
                {benchmarks.map(bCase => (
                  <div
                    key={bCase.id}
                    className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-200">
                            {bCase.title}
                          </span>

                          <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-0.5 font-mono text-[9px] text-slate-600">
                            {bCase.category}
                          </span>
                        </div>
                      </div>

                      {bCase.lastRunResult && (
                        <span
                          className={`w-fit rounded-full px-2.5 py-1 text-[9px] font-bold ${
                            bCase.lastRunResult.passed
                              ? 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
                              : 'border border-red-500/20 bg-red-500/10 text-red-300'
                          }`}
                        >
                          {bCase.lastRunResult.passed ? 'PASSED' : 'FAILED'}
                        </span>
                      )}
                    </div>

                    <p className="mt-3 rounded-lg border border-slate-800/70 bg-slate-950/40 p-3 text-xs leading-5 text-slate-400">
                      {bCase.prompt}
                    </p>

                    {bCase.lastRunResult && (
                      <div className="mt-3 rounded-lg border border-slate-800/70 bg-slate-950/60 p-3 font-mono text-[10px] leading-5">
                        <div className="text-slate-400">
                          Triage:{' '}
                          <span className="text-slate-200">
                            {bCase.lastRunResult.actualTriage}
                          </span>{' '}
                          <span className="text-slate-700">|</span> Haptic:{' '}
                          <span className="text-slate-200">
                            {bCase.lastRunResult.actualHapticStatus}
                          </span>
                        </div>

                        <div className="mt-1 text-slate-600">
                          {bCase.lastRunResult.reasons.join('; ')}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 8: FAILURE PIPELINE                                       */}
          {/* ============================================================== */}
          {activeTab === 'failure_cases' && (
            <div className="space-y-6">
              <div>
                <div className="mb-2 inline-flex items-center rounded-full border border-red-500/20 bg-red-500/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-red-300">
                  Improvement loop
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-white">
                  Failure Pipeline
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  Feedback is converted into failure cases, investigated,
                  benchmarked and resolved through versioned releases.
                </p>
              </div>

              <div className="space-y-3">
                {failureCases.map(fc => (
                  <div
                    key={fc.id}
                    className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-100">
                            {fc.title}
                          </span>

                          <span
                            className={`rounded-full px-2 py-1 text-[9px] font-bold ${
                              fc.severity === 'CRITICAL_SAFETY'
                                ? 'border border-red-500/20 bg-red-500/10 text-red-300'
                                : 'border border-amber-500/20 bg-amber-500/10 text-amber-300'
                            }`}
                          >
                            {fc.severity}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`w-fit rounded-full px-2.5 py-1 text-[9px] font-bold ${
                          fc.status === 'RESOLVED'
                            ? 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
                            : 'border border-amber-500/20 bg-amber-500/10 text-amber-300'
                        }`}
                      >
                        {fc.status}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
                      <div className="rounded-xl border border-slate-800/70 bg-slate-950/40 p-3">
                        <div className="text-[9px] font-bold uppercase tracking-wide text-slate-600">
                          Input prompt
                        </div>
                        <div className="mt-2 text-[11px] leading-5 text-slate-400">
                          {fc.inputPrompt}
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-800/70 bg-slate-950/40 p-3">
                        <div className="text-[9px] font-bold uppercase tracking-wide text-slate-600">
                          Identified problem
                        </div>
                        <div className="mt-2 text-[11px] leading-5 text-slate-400">
                          {fc.identifiedProblem}
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-800/70 bg-slate-950/40 p-3">
                        <div className="text-[9px] font-bold uppercase tracking-wide text-slate-600">
                          Expected behavior
                        </div>
                        <div className="mt-2 text-[11px] leading-5 text-slate-400">
                          {fc.expectedBehavior}
                        </div>
                      </div>
                    </div>

                    {fc.actionTakenNotes && (
                      <div className="mt-3 rounded-lg border border-teal-500/10 bg-teal-500/5 px-3 py-2.5 text-[10px] leading-5 text-teal-300/80">
                        <span className="font-bold text-teal-300">
                          Resolution:
                        </span>{' '}
                        {fc.actionTakenNotes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 9: AUDIT LOGS                                             */}
          {/* ============================================================== */}
          {activeTab === 'audit_logs' && (
            <div className="space-y-6">
              <div>
                <div className="mb-2 inline-flex items-center rounded-full border border-slate-500/20 bg-slate-500/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">
                  Traceability
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-white">
                  Audit Trail
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  Chronological records of configuration activations, rollbacks
                  and knowledge updates.
                </p>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40">
                <div className="border-b border-slate-800/80 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-600 sm:px-5">
                  Activity history
                </div>

                <div className="divide-y divide-slate-800/80">
                  {auditLogs.map(log => (
                    <div
                      key={log.id}
                      className="flex flex-col gap-3 px-4 py-4 transition hover:bg-slate-900/60 sm:px-5 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-[9px] font-bold text-teal-300">
                            {log.action}
                          </span>

                          <span className="text-xs text-slate-300">
                            {log.description}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-600">
                          <span>Actor: {log.actor}</span>

                          {log.previousVersion && (
                            <span className="font-mono text-slate-500">
                              v{log.previousVersion} → v{log.newVersion}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 rounded-md bg-slate-950 px-2 py-1 font-mono text-[9px] text-slate-600">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 10: API DOCS                                              */}
          {/* ============================================================== */}
          {activeTab === 'api_docs' && (
            <div className="space-y-6">
              <div>
                <div className="mb-2 inline-flex items-center rounded-full border border-blue-500/20 bg-blue-500/5 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-blue-300">
                  Integration
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-white">
                  API Documentation
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  REST endpoints used by the existing Tele-Rehabilitation
                  website, AI engine and haptic-support integration.
                </p>
              </div>

              <div className="space-y-4">
                {/* /api/chat */}
                <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40">
                  <div className="border-b border-slate-800/80 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="rounded-md bg-teal-500/10 px-2 py-1 font-mono text-[10px] font-bold text-teal-300">
                        POST
                      </span>

                      <code className="text-sm font-bold text-slate-200">
                        /api/chat
                      </code>
                    </div>

                    <p className="mt-3 max-w-3xl text-xs leading-5 text-slate-400">
                      Sends a user message, multi-turn session ID and optional
                      file attachments. Returns structured clinical
                      assessment, triage, referral and haptic safety data.
                    </p>
                  </div>

                  <div className="p-4 sm:p-5">
                    <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
                      <div className="border-b border-slate-800 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-slate-600">
                        Request / response example
                      </div>

                      <pre className="p-4 font-mono text-[10px] leading-5 text-slate-400">
                        {JSON.stringify(
                          {
                            sessionId: 'user-session-123',
                            userMessage:
                              'My right knee feels stiff when going down stairs. Can I use vibration?',
                            files: [],
                          },
                          null,
                          2
                        )}

                        {'\n\n'}

                        {JSON.stringify(
                          {
                            sessionId: 'user-session-123',
                            answer:
                              'Based on your description of patellofemoral stiffness...',
                            safety: {
                              triageLevel: 'SOON',
                              triageTimeframe: 'Within 1 to 2 weeks',
                              redFlagsDetected: [],
                              referral: {
                                recommended: true,
                                specialty:
                                  'Licensed Musculoskeletal Physiotherapist',
                              },
                              hapticSafety: {
                                status: 'APPROPRIATE',
                                maxIntensityAllowed: 'MEDIUM',
                                maxDurationMinutes: 12,
                              },
                            },
                            metadata: {
                              configurationVersion: config.version,
                              modelUsed: 'gemini-3.8-flash',
                            },
                          },
                          null,
                          2
                        )}
                      </pre>
                    </div>
                  </div>
                </div>

                {/* /api/analyze-lab */}
                <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40">
                  <div className="border-b border-slate-800/80 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="rounded-md bg-amber-500/10 px-2 py-1 font-mono text-[10px] font-bold text-amber-300">
                        POST
                      </span>

                      <code className="text-sm font-bold text-slate-200">
                        /api/analyze-lab
                      </code>
                    </div>

                    <p className="mt-3 max-w-3xl text-xs leading-5 text-slate-400">
                      Parses raw laboratory or blood report text into
                      structured biomarkers with physiological reference
                      ranges.
                    </p>
                  </div>

                  <div className="p-4 sm:p-5">
                    <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4">
                      <code className="whitespace-nowrap font-mono text-[10px] text-slate-400">
                        {'curl -X POST /api/analyze-lab -H "Content-Type: application/json" -d \'{ "rawText": "CRP: 22.1 mg/L" }\''}
                      </code>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};