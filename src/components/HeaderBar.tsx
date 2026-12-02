import { ArrowLeft, RotateCcw, ShieldCheck } from 'lucide-react';

interface HeaderBarProps {
  hasMessages: boolean;
  onBackHome: () => void;
  onResetSession: () => void;
  onOpenHapticGuide: () => void;
}

export function HeaderBar({
  hasMessages,
  onBackHome,
  onResetSession,
  onOpenHapticGuide,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 sm:gap-2 sm:px-3.5 sm:text-base"
            aria-label="Go to Home Page"
          >
            <ArrowLeft className="h-4 w-4 shrink-0 text-blue-700 sm:h-5 sm:w-5" aria-hidden="true" />
            <span>Home Page</span>
          </button>
          <p className="hidden text-sm font-medium text-slate-600 md:block truncate">
            Leg Health · Safety · Rehabilitation Support
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 sm:gap-2.5">
          <button
            type="button"
            onClick={onOpenHapticGuide}
            aria-label="Haptic Safety Guide"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-2.5 py-2 text-xs font-semibold text-blue-900 transition-colors hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 sm:gap-2 sm:px-3.5 sm:text-sm"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
            <span className="sm:hidden">Guide</span>
            <span className="hidden sm:inline">Haptic Guide</span>
          </button>

          {hasMessages && (
            <button
              type="button"
              onClick={onResetSession}
              aria-label="Start New Chat"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 sm:gap-2 sm:px-3.5 sm:text-sm"
            >
              <RotateCcw className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
              <span className="sm:hidden">New</span>
              <span className="hidden sm:inline">New Chat</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
