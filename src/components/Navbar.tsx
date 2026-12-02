import React from 'react';
import {
  Activity,
  Cpu,
  Sliders,
  RefreshCw,
} from 'lucide-react';
import { EngineConfiguration } from '../types/engine';

interface NavbarProps {
  activeView: 'workbench' | 'dev_center';
  setActiveView: (view: 'workbench' | 'dev_center') => void;
  config: EngineConfiguration | null;
  apiHealth: {
    available: boolean;
    reason?: string;
    model?: string;
  } | null;
  onRefreshHealth: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  setActiveView,
  config,
  apiHealth,
  onRefreshHealth,
}) => {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">

        {/* Brand */}
        <div className="flex min-w-0 items-center gap-3">
          {/* AI Logo */}
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-400/20 bg-teal-500/10 shadow-sm shadow-teal-500/10">
            <Activity className="h-5 w-5 text-teal-400" />
          </div>

          {/* Brand Text */}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-white sm:text-lg">
                TELE-REHAB <span className="text-teal-400">AI</span>
              </span>

              <span className="hidden rounded-full border border-slate-700/80 bg-slate-900/70 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wide text-slate-400 sm:inline-block">
                AI Assistant
              </span>
            </div>

            <p className="mt-0.5 hidden text-[11px] text-slate-500 md:block">
              Leg health guidance • Safety support • Rehabilitation assistance
            </p>
          </div>
        </div>

        {/* Right Side */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">

          {/* Configuration */}
          {config && (
            <div
              className="hidden items-center gap-2 rounded-lg border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5 lg:flex"
              title={`Configuration ${config.version} — ${config.status}`}
            >
              <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                Config
              </span>

              <span className="text-xs font-semibold text-teal-400">
                v{config.version}
              </span>

              <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-400">
                {config.status}
              </span>
            </div>
          )}

          {/* API Health */}
          <button
            type="button"
            onClick={onRefreshHealth}
            title={
              apiHealth?.available
                ? `Connected to ${apiHealth.model || 'AI provider'} — click to refresh`
                : apiHealth?.reason || 'AI service unavailable — click to refresh'
            }
            aria-label={
              apiHealth?.available
                ? 'AI service ready. Refresh status'
                : 'AI service offline. Refresh status'
            }
            className="group flex items-center gap-2 rounded-lg border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5 transition-all duration-200 hover:border-slate-700 hover:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
          >
            {apiHealth?.available ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-30" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>

                <span className="hidden text-[10px] font-semibold uppercase tracking-wide text-emerald-400 sm:inline">
                  Ready
                </span>
              </>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-amber-500" />

                <span className="hidden text-[10px] font-semibold uppercase tracking-wide text-amber-400 sm:inline">
                  Offline
                </span>
              </>
            )}

            <RefreshCw className="h-3 w-3 text-slate-500 transition-transform duration-300 group-hover:rotate-180 group-hover:text-slate-300" />
          </button>

          {/* View Navigation */}
          <nav
            aria-label="Application navigation"
            className="flex rounded-xl border border-slate-800/80 bg-slate-900/60 p-1"
          >
            {/* Workbench */}
            <button
              type="button"
              onClick={() => setActiveView('workbench')}
              aria-current={activeView === 'workbench' ? 'page' : undefined}
              className={`flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-all duration-200 sm:px-3 ${
                activeView === 'workbench'
                  ? 'bg-teal-500 text-slate-950 shadow-sm shadow-teal-500/20'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              <span>Workbench</span>
            </button>

            {/* Control Center */}
            <button
              type="button"
              onClick={() => setActiveView('dev_center')}
              aria-current={activeView === 'dev_center' ? 'page' : undefined}
              className={`flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-all duration-200 sm:px-3 ${
                activeView === 'dev_center'
                  ? 'bg-teal-500 text-slate-950 shadow-sm shadow-teal-500/20'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Control Center</span>
              <span className="sm:hidden">Control</span>
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
};