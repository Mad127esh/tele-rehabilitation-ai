import { AlertTriangle, BatteryCharging, Power, ShieldAlert, X } from 'lucide-react';

interface HapticInfoDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function HapticInfoDrawer({ open, onClose }: HapticInfoDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="haptic-guide-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 id="haptic-guide-title" className="text-xl font-bold text-slate-900">
              Haptic Vibration Strap Safety Guide
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              How the physical RehabCare wearable unit works and when not to use it
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close haptic safety guide"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-base leading-relaxed text-slate-800">
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
            <div className="flex items-center gap-2 font-semibold text-blue-950">
              <Power className="h-5 w-5 text-blue-700" aria-hidden="true" />
              <span>Manual Control Only</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              Your wearable vibration strap uses a rechargeable battery, a manual ON/OFF switch, a
              motor pouch, and a Velcro strap. There is no Wi-Fi, Bluetooth, mobile app, or remote
              control—you always turn it on and off by hand.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <BatteryCharging className="h-5 w-5 text-blue-700" aria-hidden="true" />
              <span>Safe Usage Basics</span>
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              <li>Wear the pouch over thin clothing on soft muscle tissue—never over bare bone.</li>
              <li>Fasten the Velcro strap snugly so two fingers fit easily underneath.</li>
              <li>Keep sessions brief (5 to 10 minutes) for gentle comfort only.</li>
              <li>Vibration is for temporary comfort—it does not diagnose, treat, or cure conditions.</li>
            </ul>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex items-center gap-2 font-semibold text-amber-950">
              <AlertTriangle className="h-5 w-5 text-amber-700" aria-hidden="true" />
              <span>Do Not Use Vibration If You Have</span>
            </div>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-amber-950">
              <li>Sudden calf swelling, warmth, redness, or suspected blood clot</li>
              <li>Numbness, tingling, or reduced feeling (such as diabetic neuropathy)</li>
              <li>Open skin wounds, rashes, skin infection, or recent surgery stitches</li>
              <li>Suspected fracture, severe pain, or inability to stand on the leg</li>
              <li>An implanted electronic medical device unless cleared by your doctor</li>
            </ul>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" aria-hidden="true" />
            <span>
              Switch the device OFF immediately if you feel sharper pain, tingling, dizziness, or
              skin irritation.
            </span>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl bg-blue-700 px-6 py-2.5 text-base font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
