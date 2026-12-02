import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Hospital,
  Info,
  RefreshCw,
  ShieldAlert,
  Vibrate,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { EngineResponse } from '../types/engine.ts';

export interface ChatThreadItem {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  imagePreviewUrl?: string;
  response?: EngineResponse;
  error?: {
    title: string;
    message: string;
    code?: string;
    status?: number;
  };
  retryPayload?: {
    message: string;
    image?: {
      dataUrl: string;
      mimeType?: string;
      category?: 'xray' | 'report' | 'leg_photo' | 'other';
    };
  };
}

interface ChatMessageProps {
  item: ChatThreadItem;
  onRetry: (item: ChatThreadItem) => void;
  onOpenNearbyCare: (
    specialty?: string,
    urgency?: 'EMERGENCY' | 'URGENT' | 'ROUTINE',
  ) => void;
  onUsePrompt: (prompt: string) => void;
}

function normalizeMarkdown(content: string): string {
  return content.replace(/\\([#*_>-]|\.)/g, '$1');
}

export function ChatMessage({
  item,
  onRetry,
  onOpenNearbyCare,
}: ChatMessageProps) {
  if (item.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-xl rounded-2xl rounded-br-sm bg-blue-700 px-5 py-3.5 text-base leading-relaxed text-white shadow-xs">
          {item.imagePreviewUrl && (
            <div className="mb-3 overflow-hidden rounded-xl border border-blue-500/40 bg-blue-900/30">
              <img
                src={item.imagePreviewUrl}
                alt="Uploaded image"
                className="max-h-56 w-full object-contain"
              />
            </div>
          )}
          <p className="whitespace-pre-wrap">{item.text}</p>
        </div>
      </div>
    );
  }

  if (item.role === 'error') {
    return (
      <div className="flex justify-start">
        <div className="w-full max-w-2xl rounded-2xl border border-red-200 bg-red-50/70 p-5 text-slate-900">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-red-700" />
            <div className="flex-1">
              <h3 className="text-lg font-bold text-red-950">
                {item.error?.title || 'Unable to complete the request'}
              </h3>
              <p className="mt-1.5 text-base leading-relaxed text-red-900">
                {item.error?.message || item.text}
              </p>
              {item.retryPayload && (
                <button
                  type="button"
                  onClick={() => onRetry(item)}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-2 text-base font-semibold text-red-900 hover:bg-red-100"
                >
                  <RefreshCw className="h-4 w-4" />
                  Try again
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const res = item.response;
  if (!res) return null;

  const { safety } = res;
  const isEmergency = safety.triageLevel === 'EMERGENCY';
  const isUrgent = safety.triageLevel === 'URGENT';
  const referral = safety.referral;
  const haptic = safety.hapticSafety;

  return (
    <div className="flex justify-start">
      <div className="w-full max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        {(isEmergency || isUrgent) && (
          <div
            role="alert"
            className={`rounded-xl border p-4 ${
              isEmergency
                ? 'border-red-300 bg-red-50 text-red-950'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            <div className="flex items-start gap-3">
              <AlertOctagon className="mt-0.5 h-6 w-6 shrink-0" />
              <div>
                <h3 className="text-lg font-bold">
                  {isEmergency
                    ? 'Emergency care recommended'
                    : 'Prompt medical review recommended'}
                </h3>
                <p className="mt-1 text-base leading-relaxed">
                  {safety.triageTimeframe}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="text-base leading-7 text-slate-800
            [&_h1]:mb-3 [&_h1]:mt-6 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-slate-950
            [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-slate-950
            [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-slate-950
            [&_p]:mb-3
            [&_strong]:font-bold [&_strong]:text-slate-950
            [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6
            [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6
            [&_li]:pl-1
            [&_hr]:my-5 [&_hr]:border-slate-200">

            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {normalizeMarkdown(res.answer)}
            </ReactMarkdown>
        </div>

        {safety.redFlagsDetected.length > 0 && (
          <section className="space-y-2 border-t border-slate-100 pt-4">
            <h4 className="flex items-center gap-2 font-bold text-amber-900">
              <ShieldAlert className="h-4 w-4" />
              Safety observations
            </h4>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              {safety.redFlagsDetected.map(
                (flag: EngineResponse['safety']['redFlagsDetected'][number]) => (
                <li key={flag.ruleId}>
                  <strong>{flag.name}: </strong>
                  {flag.explanation}
                </li>
              ))}
            </ul>
          </section>
        )}

        {haptic.status !== 'NOT_APPLICABLE' && (
          <section className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2.5">
            <h4 className="flex items-center gap-1.5 text-sm font-bold text-blue-950">
              <Vibrate className="h-4 w-4 text-blue-700" />
              Haptic vibration safety
            </h4>

            <div className="flex items-center gap-2 text-xs font-semibold">
              {haptic.status === 'APPROPRIATE' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-700" />
              )}
              {haptic.status.replaceAll('_', ' ')}
            </div>

            <p className="text-xs leading-5 text-slate-700">
              Maximum permitted intensity: {haptic.maxIntensityAllowed}
            </p>

            <p className="text-xs leading-5 text-slate-700">
              Maximum duration: {haptic.maxDurationMinutes} minutes
            </p>

            {haptic.contraindicationReasons.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-red-900">
                  Reasons to avoid vibration
                </p>

                <ul className="list-disc space-y-1 pl-5 text-xs leading-5 text-slate-700">
                  {haptic.contraindicationReasons.map(
                    (reason: string, index: number) => (
                      <li key={index}>{reason}</li>
                    ),
                  )}
                </ul>
              </div>
            )}

            {haptic.safetyPrecautions.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Safety precautions
                </p>

                <ul className="list-disc space-y-1 pl-5 text-xs leading-5 text-slate-700">
                  {haptic.safetyPrecautions.map(
                    (precaution: string, index: number) => (
                      <li key={index}>{precaution}</li>
                    ),
                  )}
                </ul>
              </div>
            )}
          </section>
        )}

        {referral.recommended && (
          <section className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2.5">
            <h4 className="flex items-center gap-1.5 text-sm font-bold text-blue-950">
              <Hospital className="h-5 w-5 text-blue-700" />
              Professional medical care
            </h4>

            {referral.specialty && (
              <p className="mt-2 text-sm text-slate-700">
                Suggested specialty: {referral.specialty}
              </p>
            )}

            {referral.rationale && (
              <p className="mt-1 text-sm text-slate-700">
                {referral.rationale}
              </p>
            )}

            
          </section>
        )}

        {res.labAnalysis && (
          <section className="border-t border-slate-100 pt-4">
            <h4 className="flex items-center gap-2 font-bold text-blue-900">
              <Info className="h-4 w-4" />
              Lab report analysis
            </h4>
            <p className="mt-2 text-sm text-slate-600">
              Lab analysis data was returned by the engine. Detailed presentation
              will be added after checking its exact result structure.
            </p>
          </section>
        )}

        {res.imageAnalysis && (
          <section className="border-t border-slate-100 pt-4">
            <h4 className="font-bold text-blue-900">
              Image analysis information
            </h4>
            <p className="mt-2 text-sm text-slate-600">
              Image analysis information was returned by the engine. Detailed
              presentation will be added after checking its exact result
              structure.
            </p>
          </section>
        )}

        <div className="mt-4 border-t border-slate-100 pt-4">
          <div className="rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 via-white to-indigo-50 p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                <Hospital className="h-5 w-5" aria-hidden="true" />
              </div>

              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-slate-900">
                  Looking for care nearby?
                </h4>

                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Find nearby healthcare facilities based on your needs and
                  preferred location.
                </p>

                <button
                  type="button"
                  onClick={() =>
                    onOpenNearbyCare(
                      referral.specialty,
                      isEmergency
                        ? 'EMERGENCY'
                        : isUrgent
                          ? 'URGENT'
                          : 'ROUTINE',
                    )
                  }
                  className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-800 hover:shadow-md"
                >
                  <span>Find Nearby Care</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            Educational support only · Does not replace a qualified healthcare
            professional.
          </p>
        </div>
      </div>
    </div>
  );
}