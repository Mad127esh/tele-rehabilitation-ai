import { Activity, FileImage, HelpCircle, MapPin } from 'lucide-react';

interface QuickActionsProps {
  onSelectLegHealth: () => void;
  onSelectUploadReport: () => void;
  onSelectAskQuestion: () => void;
  onSelectNearbyCare: () => void;
}

export function QuickActions({
  onSelectLegHealth,
  onSelectUploadReport,
  onSelectAskQuestion,
  onSelectNearbyCare,
}: QuickActionsProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <button
        type="button"
        onClick={onSelectLegHealth}
        className="flex min-h-[56px] items-center gap-2.5 rounded-2xl border border-blue-200 bg-white px-3.5 py-3 text-left text-sm font-semibold text-slate-900 transition-colors hover:border-blue-400 hover:bg-blue-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:text-base"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <Activity className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="whitespace-nowrap">Leg Health</span>
      </button>

      <button
        type="button"
        onClick={onSelectUploadReport}
        className="flex min-h-[56px] items-center gap-2.5 rounded-2xl border border-blue-200 bg-white px-3.5 py-3 text-left text-sm font-semibold text-slate-900 transition-colors hover:border-blue-400 hover:bg-blue-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:text-base"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <FileImage className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="whitespace-nowrap">Upload Report</span>
      </button>

      <button
        type="button"
        onClick={onSelectAskQuestion}
        className="flex min-h-[56px] items-center gap-2.5 rounded-2xl border border-blue-200 bg-white px-3.5 py-3 text-left text-sm font-semibold text-slate-900 transition-colors hover:border-blue-400 hover:bg-blue-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:text-base"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <HelpCircle className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="whitespace-nowrap">Ask a Question</span>
      </button>

      <button
        type="button"
        onClick={onSelectNearbyCare}
        className="flex min-h-[56px] items-center gap-2.5 rounded-2xl border border-blue-200 bg-white px-3.5 py-3 text-left text-sm font-semibold text-slate-900 transition-colors hover:border-blue-400 hover:bg-blue-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:text-base"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <MapPin className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="whitespace-nowrap">Find Nearby Care</span>
      </button>
    </div>
  );
}
