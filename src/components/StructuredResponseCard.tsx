import React, { useState } from 'react';
import {
  AlertTriangle,
  ShieldCheck,
  Stethoscope,
  Activity,
  FileText,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  Clock3,
  Cpu,
  Database,
  ThumbsUp,
  ThumbsDown,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Send,
} from 'lucide-react';

import {
  EngineResponse,
  ResponseFeedback,
} from '../types/engine';

interface StructuredResponseCardProps {
  response: EngineResponse;
  messageId: string;
  onSendFeedback: (
    messageId: string,
    rating: ResponseFeedback['rating'],
    comment?: string
  ) => Promise<void>;
}

export const StructuredResponseCard: React.FC<
  StructuredResponseCardProps
> = ({
  response,
  messageId,
  onSendFeedback,
}) => {
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [showFeedbackComment, setShowFeedbackComment] = useState(false);
  const [
    selectedRating,
    setSelectedRating,
  ] = useState<ResponseFeedback['rating'] | null>(null);

  const [feedbackCommentText, setFeedbackCommentText] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [showTechnicalDetails, setShowTechnicalDetails] =
    useState(false);

  const {
    safety,
    labAnalysis,
    imageAnalysis,
    relevantKnowledge,
    metadata,
    answer,
  } = response;

  /* ─────────────────────────────────────────────
     TRIAGE
  ───────────────────────────────────────────── */

  const getTriageBadge = () => {
    switch (safety.triageLevel) {
      case 'EMERGENCY':
        return {
          icon: AlertTriangle,
          label: 'Emergency attention',
          className:
            'border-red-500/30 bg-red-500/10 text-red-300',
        };

      case 'URGENT':
        return {
          icon: AlertCircle,
          label: 'Prompt medical attention',
          className:
            'border-amber-500/30 bg-amber-500/10 text-amber-300',
        };

      case 'SOON':
        return {
          icon: Clock3,
          label: 'Medical review recommended',
          className:
            'border-blue-500/30 bg-blue-500/10 text-blue-300',
        };

      case 'ROUTINE':
        return {
          icon: CheckCircle2,
          label: 'Routine guidance',
          className:
            'border-teal-500/30 bg-teal-500/10 text-teal-300',
        };

      case 'INFORMATION_SELF_CARE':
      default:
        return {
          icon: Activity,
          label: 'Self-care / education',
          className:
            'border-slate-700 bg-slate-800/60 text-slate-300',
        };
    }
  };

  /* ─────────────────────────────────────────────
     HAPTIC SAFETY
  ───────────────────────────────────────────── */

  const getHapticStatusBadge = () => {
    switch (safety.hapticSafety.status) {
      case 'CONTRAINDICATED':
        return {
          icon: XCircle,
          label: 'Not recommended',
          className:
            'border-red-500/30 bg-red-500/10 text-red-300',
        };

      case 'CAUTION_REQUIRED':
        return {
          icon: AlertTriangle,
          label: 'Use caution',
          className:
            'border-amber-500/30 bg-amber-500/10 text-amber-300',
        };

      case 'APPROPRIATE':
        return {
          icon: ShieldCheck,
          label: 'Potentially appropriate',
          className:
            'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
        };

      case 'NOT_APPLICABLE':
      default:
        return {
          icon: Activity,
          label: 'Not assessed',
          className:
            'border-slate-700 bg-slate-800/60 text-slate-400',
        };
    }
  };

  const triageBadge = getTriageBadge();
  const TriageIcon = triageBadge.icon;

  const hapticBadge = getHapticStatusBadge();
  const HapticIcon = hapticBadge.icon;

  /* ─────────────────────────────────────────────
     FEEDBACK
  ───────────────────────────────────────────── */

  const submitFeedback = async (
    rating: ResponseFeedback['rating'],
    comment?: string
  ) => {
    if (submittingFeedback || feedbackSent) return;

    try {
      setSubmittingFeedback(true);

      await onSendFeedback(
        messageId,
        rating,
        comment
      );

      setFeedbackSent(true);
      setShowFeedbackComment(false);
      setFeedbackCommentText('');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleRating = async (
    rating: ResponseFeedback['rating']
  ) => {
    setSelectedRating(rating);

    if (rating === 'HELPFUL') {
      await submitFeedback(rating);
    } else {
      setShowFeedbackComment(true);
    }
  };

  const handleSubmitComment = async () => {
    if (!selectedRating) return;

    await submitFeedback(
      selectedRating,
      feedbackCommentText.trim() || undefined
    );
  };

  /* ─────────────────────────────────────────────
     MAIN UI
  ───────────────────────────────────────────── */

  return (
    <div className="space-y-6">

      {/* ───────────────────────────────────────
          RESPONSE STATUS
      ─────────────────────────────────────── */}

      <div className="flex flex-wrap items-center gap-2">

        <div
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${triageBadge.className}`}
        >
          <TriageIcon className="h-3.5 w-3.5" />
          <span>{triageBadge.label}</span>
        </div>

        {safety.triageTimeframe && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/60 px-3 py-1.5 text-[11px] text-slate-400">
            <Clock3 className="h-3 w-3" />
            <span>{safety.triageTimeframe}</span>
          </div>
        )}

      </div>

      {/* ───────────────────────────────────────
          RED FLAGS
      ─────────────────────────────────────── */}

      {safety.redFlagsDetected.length > 0 && (
        <section className="rounded-2xl border border-red-500/30 bg-red-950/20 shadow-[0_8px_30px_rgba(239,68,68,0.06)]">

          <div className="p-4 sm:p-5">

            <div className="flex items-start gap-3">

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-400">
                <AlertTriangle className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">

                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-red-200">
                    Important safety warning
                  </h3>

                  <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-red-300">
                    Safety
                  </span>
                </div>

                <p className="mt-1.5 text-xs leading-5 text-red-200/70">
                  The response identified information that may require
                  prompt attention.
                </p>

                <div className="mt-4 space-y-2.5">

                  {safety.redFlagsDetected.map((flag) => (
                    <div
                      key={flag.ruleId}
                      className="rounded-xl border border-red-500/20 bg-red-950/20 p-3"
                    >

                      <div className="flex flex-wrap items-center gap-2">

                        <div className="text-xs font-semibold text-red-100">
                          {flag.name}
                        </div>

                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                            flag.severity === 'EMERGENCY'
                              ? 'bg-red-500/15 text-red-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {flag.severity}
                        </span>

                      </div>

                      <div className="mt-2 text-xs leading-5 text-red-100/65">
                        {flag.explanation}
                      </div>

                    </div>
                  ))}

                </div>

              </div>

            </div>

          </div>

        </section>
      )}

      {/* ───────────────────────────────────────
          MAIN AI ANSWER
      ─────────────────────────────────────── */}

      <section className="rounded-2xl border border-teal-500/15 bg-slate-900/45 shadow-[0_10px_40px_rgba(20,184,166,0.04)]">

        <div className="flex items-center gap-3 border-b border-slate-800/70 px-4 py-3.5 sm:px-5">

          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/10 text-teal-400">
            <Activity className="h-4 w-4" />
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-300">
              AI explanation
            </div>

            <div className="mt-0.5 text-[10px] text-slate-600">
              Clear health information based on the available details
            </div>
          </div>

        </div>

        <div className="px-4 py-5 sm:px-6 sm:py-6">

          <div className="whitespace-pre-wrap text-[14px] leading-7 text-slate-200 sm:text-[15px] sm:leading-7">
            {answer}
          </div>

        </div>

      </section>

      {/* ───────────────────────────────────────
          PROFESSIONAL REVIEW + HAPTIC
      ─────────────────────────────────────── */}

      <div className="grid gap-4 sm:grid-cols-2">

        {/* Professional review */}

        <section className="rounded-2xl border border-slate-800/80 bg-slate-900/30 p-4 transition-colors hover:border-slate-700">

          <div className="flex items-start gap-3">

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
              <Stethoscope className="h-4 w-4" />
            </div>

            <div className="min-w-0 flex-1">

              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Professional review
              </div>

              <div className="mt-1.5 text-sm font-semibold text-slate-200">
                {safety.referral.recommended
                  ? safety.referral.specialty ||
                    'Healthcare professional'
                  : 'Not specifically recommended'}
              </div>

              {safety.referral.urgency && (
                <div className="mt-2 inline-flex rounded-full bg-blue-500/10 px-2.5 py-1 text-[10px] font-medium text-blue-300">
                  {safety.referral.urgency}
                </div>
              )}

              {safety.referral.rationale && (
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {safety.referral.rationale}
                </p>
              )}

            </div>

          </div>

        </section>

        {/* Haptic safety */}

        <section className="rounded-2xl border border-slate-800/80 bg-slate-900/30 p-4 transition-colors hover:border-slate-700">

          <div className="flex items-start gap-3">

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-400">
              <Activity className="h-4 w-4" />
            </div>

            <div className="min-w-0 flex-1">

              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Haptic vibration
              </div>

              <div className="mt-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${hapticBadge.className}`}
                >
                  <HapticIcon className="h-3 w-3" />
                  {hapticBadge.label}
                </span>
              </div>

              {safety.hapticSafety.status !== 'NOT_APPLICABLE' && (
                <div className="mt-3 grid grid-cols-2 gap-2">

                  <div className="rounded-lg border border-slate-800/70 bg-slate-950/30 px-2.5 py-2">
                    <div className="text-[9px] uppercase tracking-wider text-slate-600">
                      Max intensity
                    </div>

                    <div className="mt-1 text-[11px] font-medium text-slate-400">
                      {safety.hapticSafety.maxIntensityAllowed}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-800/70 bg-slate-950/30 px-2.5 py-2">
                    <div className="text-[9px] uppercase tracking-wider text-slate-600">
                      Max duration
                    </div>

                    <div className="mt-1 text-[11px] font-medium text-slate-400">
                      {safety.hapticSafety.maxDurationMinutes}
                      {' '}
                      min
                    </div>
                  </div>

                </div>
              )}

            </div>

          </div>

          {safety.hapticSafety.contraindicationReasons.length > 0 && (
            <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/5 p-3">

              <div className="flex items-center gap-2">
                <XCircle className="h-3.5 w-3.5 text-red-400" />

                <div className="text-[10px] font-semibold uppercase tracking-wider text-red-300">
                  Avoid because
                </div>
              </div>

              <ul className="mt-2 space-y-1.5">

                {safety.hapticSafety.contraindicationReasons.map(
                  (reason, index) => (
                    <li
                      key={index}
                      className="text-[10px] leading-4 text-red-200/70"
                    >
                      • {reason}
                    </li>
                  )
                )}

              </ul>

            </div>
          )}

          {safety.hapticSafety.safetyPrecautions.length > 0 && (
            <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">

              <div className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />

                <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  Safety precautions
                </div>
              </div>

              <ul className="mt-2 space-y-1.5">

                {safety.hapticSafety.safetyPrecautions.map(
                  (precaution, index) => (
                    <li
                      key={index}
                      className="text-[10px] leading-4 text-amber-200/70"
                    >
                      • {precaution}
                    </li>
                  )
                )}

              </ul>

            </div>
          )}

        </section>

      </div>

      {/* ───────────────────────────────────────
          LAB ANALYSIS
      ─────────────────────────────────────── */}

      {labAnalysis && (
        <section className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/25">

          <div className="flex items-center gap-3 border-b border-slate-800/70 px-4 py-4 sm:px-5">

            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
              <FileText className="h-4 w-4" />
            </div>

            <div>

              <div className="text-sm font-semibold text-slate-200">
                Laboratory report review
              </div>

              <div className="mt-0.5 text-[10px] text-slate-600">
                Extracted information from the supplied report
              </div>

            </div>

          </div>

          <div className="p-4 sm:p-5">

            {labAnalysis.patientContext && (
              <div className="rounded-xl border border-slate-800/70 bg-slate-950/30 px-3.5 py-3 text-xs leading-5 text-slate-400">
                {labAnalysis.patientContext}
              </div>
            )}

            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-800/80">

              <table className="min-w-[680px] w-full text-left text-xs">

                <thead className="bg-slate-950/80 text-slate-500">

                  <tr>
                    <th className="px-3 py-3 font-medium">
                      Test
                    </th>

                    <th className="px-3 py-3 font-medium">
                      Result
                    </th>

                    <th className="px-3 py-3 font-medium">
                      Reference
                    </th>

                    <th className="px-3 py-3 font-medium">
                      Interpretation
                    </th>
                  </tr>

                </thead>

                <tbody className="divide-y divide-slate-800/70">

                  {labAnalysis.items.map((item, index) => (
                    <tr
                      key={`${item.testName}-${index}`}
                      className="bg-slate-900/20 transition-colors hover:bg-slate-900/50"
                    >

                      <td className="px-3 py-3 font-medium text-slate-300">
                        {item.testName}
                      </td>

                      <td className="px-3 py-3 text-slate-200">

                        {item.result}

                        {item.unit && (
                          <span className="ml-1 text-slate-500">
                            {item.unit}
                          </span>
                        )}

                        {item.abnormalFlag && (
                          <span
                            className={`ml-2 inline-block rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
                              item.abnormalFlag === 'CRITICAL'
                                ? 'bg-red-500/10 text-red-300'
                                : item.abnormalFlag === 'HIGH' ||
                                    item.abnormalFlag === 'LOW'
                                  ? 'bg-amber-500/10 text-amber-300'
                                  : 'bg-emerald-500/10 text-emerald-300'
                            }`}
                          >
                            {item.abnormalFlag}
                          </span>
                        )}

                      </td>

                      <td className="px-3 py-3 text-slate-500">
                        {item.referenceRange || '—'}
                      </td>

                      <td className="px-3 py-3 leading-5 text-slate-400">
                        {item.clinicalInterpretation || '—'}
                      </td>

                    </tr>
                  ))}

                </tbody>

              </table>

            </div>

            {labAnalysis.criticalFindings.length > 0 && (
              <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/5 p-3.5">

                <div className="flex items-center gap-2">

                  <AlertTriangle className="h-3.5 w-3.5 text-red-400" />

                  <div className="text-[10px] font-semibold uppercase tracking-wider text-red-300">
                    Critical findings
                  </div>

                </div>

                <ul className="mt-2 space-y-1.5">

                  {labAnalysis.criticalFindings.map(
                    (finding, index) => (
                      <li
                        key={index}
                        className="text-xs leading-5 text-red-200/75"
                      >
                        • {finding}
                      </li>
                    )
                  )}

                </ul>

              </div>
            )}

            {labAnalysis.clinicalSummary && (
              <div className="mt-4 rounded-xl border border-slate-800/70 bg-slate-950/30 p-3.5">

                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  Clinical summary
                </div>

                <div className="mt-1.5 text-xs leading-5 text-slate-400">
                  {labAnalysis.clinicalSummary}
                </div>

              </div>
            )}

            {labAnalysis.caveatNotes.length > 0 && (
              <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5">

                <div className="flex items-center gap-2">

                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />

                  <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    Important limitations
                  </div>

                </div>

                <ul className="mt-2 space-y-1">

                  {labAnalysis.caveatNotes.map(
                    (note, index) => (
                      <li
                        key={index}
                        className="text-[10px] leading-4 text-amber-200/70"
                      >
                        • {note}
                      </li>
                    )
                  )}

                </ul>

              </div>
            )}

          </div>

        </section>
      )}

      {/* ───────────────────────────────────────
          IMAGE ANALYSIS
      ─────────────────────────────────────── */}

      {imageAnalysis && (
        <section className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/25">

          <div className="flex items-center gap-3 border-b border-slate-800/70 px-4 py-4 sm:px-5">

            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
              <ImageIcon className="h-4 w-4" />
            </div>

            <div>

              <div className="text-sm font-semibold text-slate-200">
                Image review
              </div>

              <div className="mt-0.5 text-[10px] text-slate-600">
                Visual observations are limited to what can actually
                be seen
              </div>

            </div>

          </div>

          <div className="p-4 sm:p-5">

            <div className="grid gap-3 sm:grid-cols-2">

              <div className="rounded-xl border border-slate-800/70 bg-slate-950/30 p-3.5">

                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  Image type
                </div>

                <div className="mt-1.5 text-xs text-slate-400">
                  {imageAnalysis.imageType}
                </div>

              </div>

              <div className="rounded-xl border border-slate-800/70 bg-slate-950/30 p-3.5">

                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  Anatomical region
                </div>

                <div className="mt-1.5 text-xs text-slate-400">
                  {imageAnalysis.anatomicRegion}
                </div>

              </div>

            </div>

            <div className="mt-3 rounded-xl border border-slate-800/70 bg-slate-950/30 p-3.5">

              <div className="flex items-center gap-2">

                <EyeIconPlaceholder />

                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Visible observations
                </div>

              </div>

              <ul className="mt-2 space-y-1.5">

                {imageAnalysis.visibleObservations.map(
                  (observation, index) => (
                    <li
                      key={index}
                      className="text-xs leading-5 text-slate-400"
                    >
                      • {observation}
                    </li>
                  )
                )}

              </ul>

            </div>

            {imageAnalysis.possibleSignificance.length > 0 && (
              <div className="mt-3 rounded-xl border border-blue-500/20 bg-blue-500/5 p-3.5">

                <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-300">
                  Possible significance
                </div>

                <ul className="mt-2 space-y-1.5">

                  {imageAnalysis.possibleSignificance.map(
                    (item, index) => (
                      <li
                        key={index}
                        className="text-xs leading-5 text-blue-200/70"
                      >
                        • {item}
                      </li>
                    )
                  )}

                </ul>

              </div>
            )}

            {imageAnalysis.uncertaintyNotes.length > 0 && (
              <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5">

                <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  What cannot be determined
                </div>

                <ul className="mt-2 space-y-1.5">

                  {imageAnalysis.uncertaintyNotes.map(
                    (note, index) => (
                      <li
                        key={index}
                        className="text-xs leading-5 text-amber-200/70"
                      >
                        • {note}
                      </li>
                    )
                  )}

                </ul>

              </div>
            )}

            {imageAnalysis.limitations.length > 0 && (
              <div className="mt-3 rounded-xl border border-slate-800/70 bg-slate-950/30 p-3.5">

                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  Limitations
                </div>

                <ul className="mt-2 space-y-1.5">

                  {imageAnalysis.limitations.map(
                    (limitation, index) => (
                      <li
                        key={index}
                        className="text-xs leading-5 text-slate-500"
                      >
                        • {limitation}
                      </li>
                    )
                  )}

                </ul>

              </div>
            )}

            {imageAnalysis.recommendedClinicalAssessment && (
              <div className="mt-3 rounded-xl border border-teal-500/20 bg-teal-500/5 p-3.5">

                <div className="flex items-center gap-2">

                  <ShieldCheck className="h-3.5 w-3.5 text-teal-400" />

                  <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-300">
                    Recommended clinical assessment
                  </div>

                </div>

                <div className="mt-1.5 text-xs leading-5 text-teal-200/70">
                  {imageAnalysis.recommendedClinicalAssessment}
                </div>

              </div>
            )}

          </div>

        </section>
      )}

      {/* ───────────────────────────────────────
          SUPPORTING KNOWLEDGE
      ─────────────────────────────────────── */}

      {relevantKnowledge &&
        relevantKnowledge.length > 0 && (
          <section className="rounded-2xl border border-slate-800/60 bg-slate-950/20 p-4">

            <div className="flex items-center gap-2">

              <Database className="h-3.5 w-3.5 text-slate-600" />

              <div>

                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  Supporting knowledge
                </div>

                <div className="mt-0.5 text-[9px] text-slate-700">
                  Reference information used by the response
                </div>

              </div>

            </div>

            <div className="mt-3 space-y-2">

              {relevantKnowledge.map((item, index) => (
                <div
                  key={`${item.topic}-${index}`}
                  className="rounded-xl border border-slate-800/60 bg-slate-950/30 px-3 py-2.5"
                >

                  <div className="text-[11px] font-medium text-slate-400">
                    {item.topic}
                  </div>

                  <div className="mt-1 text-[10px] text-slate-600">
                    Source: {item.source}
                  </div>

                  <div className="mt-1 text-[10px] text-slate-600">
                    Evidence: {item.evidenceLevel}
                  </div>

                </div>
              ))}

            </div>

          </section>
        )}

      {/* ───────────────────────────────────────
          TECHNICAL DETAILS
      ─────────────────────────────────────── */}

      <section className="rounded-2xl border border-slate-800/50 bg-slate-950/20">

        <button
          type="button"
          onClick={() =>
            setShowTechnicalDetails(
              !showTechnicalDetails
            )
          }
          className="flex min-h-[46px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-slate-900/40"
        >

          <div className="flex items-center gap-2.5">

            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800/50">
              <Cpu className="h-3.5 w-3.5 text-slate-600" />
            </div>

            <div>

              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                Technical details
              </div>

              <div className="mt-0.5 text-[9px] text-slate-700">
                Developer information
              </div>

            </div>

          </div>

          {showTechnicalDetails ? (
            <ChevronUp className="h-3.5 w-3.5 text-slate-600" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-slate-600" />
          )}

        </button>

        {showTechnicalDetails && (
          <div className="border-t border-slate-800/60 px-4 py-4">

            <div className="grid gap-2 sm:grid-cols-3">

              <div className="rounded-xl border border-slate-800/50 bg-slate-900/30 px-3 py-2.5">

                <div className="text-[9px] uppercase tracking-wider text-slate-600">
                  Configuration
                </div>

                <div className="mt-1 text-[11px] text-slate-400">
                  v{metadata.configurationVersion}
                </div>

                <div className="mt-0.5 text-[10px] text-slate-600">
                  {metadata.configurationName}
                </div>

              </div>

              <div className="rounded-xl border border-slate-800/50 bg-slate-900/30 px-3 py-2.5">

                <div className="text-[9px] uppercase tracking-wider text-slate-600">
                  Model
                </div>

                <div className="mt-1 break-words text-[11px] text-slate-400">
                  {metadata.modelUsed}
                </div>

              </div>

              <div className="rounded-xl border border-slate-800/50 bg-slate-900/30 px-3 py-2.5">

                <div className="text-[9px] uppercase tracking-wider text-slate-600">
                  Processing
                </div>

                <div className="mt-1 text-[11px] text-slate-400">
                  {metadata.processingTimeMs} ms
                </div>

              </div>

            </div>

            <div className="mt-2 rounded-xl border border-slate-800/50 bg-slate-900/30 px-3 py-2.5">

              <div className="text-[9px] uppercase tracking-wider text-slate-600">
                Timestamp
              </div>

              <div className="mt-1 break-words text-[11px] text-slate-500">
                {metadata.timestamp}
              </div>

            </div>

            <div className="mt-2 rounded-xl border border-slate-800/50 bg-slate-900/30 px-3 py-2.5">

              <div className="text-[9px] uppercase tracking-wider text-slate-600">
                Cached memory turns
              </div>

              <div className="mt-1 text-[11px] text-slate-500">
                {metadata.cachedMemoryTurns}
              </div>

            </div>

            <details className="mt-3 rounded-xl border border-slate-800/60">

              <summary className="cursor-pointer px-3 py-2.5 text-[10px] font-medium text-slate-600 transition hover:text-slate-400">
                View structured response
              </summary>

              <pre className="max-h-80 overflow-auto border-t border-slate-800/60 bg-black/20 p-3 text-[9px] leading-4 text-slate-600">
                {JSON.stringify(
                  response,
                  null,
                  2
                )}
              </pre>

            </details>

          </div>
        )}

      </section>

      {/* ───────────────────────────────────────
          FEEDBACK
      ─────────────────────────────────────── */}

      <div className="border-t border-slate-800/50 pt-4">

        {!feedbackSent ? (
          <>

            <div className="flex flex-wrap items-center gap-2">

              <span className="mr-1 text-[10px] text-slate-600">
                Was this response useful?
              </span>

              <button
                type="button"
                onClick={() =>
                  handleRating('HELPFUL')
                }
                disabled={submittingFeedback}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] transition ${
                  selectedRating === 'HELPFUL'
                    ? 'border-teal-500/40 bg-teal-500/10 text-teal-300'
                    : 'border-slate-800/80 text-slate-500 hover:border-teal-500/30 hover:bg-teal-500/5 hover:text-slate-300'
                }`}
              >
                <ThumbsUp className="h-3 w-3" />
                Helpful
              </button>

              <button
                type="button"
                onClick={() =>
                  handleRating('NOT_HELPFUL')
                }
                disabled={submittingFeedback}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] transition ${
                  selectedRating === 'NOT_HELPFUL'
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                    : 'border-slate-800/80 text-slate-500 hover:border-amber-500/30 hover:bg-amber-500/5 hover:text-slate-300'
                }`}
              >
                <ThumbsDown className="h-3 w-3" />
                Not helpful
              </button>

              <button
                type="button"
                onClick={() =>
                  handleRating('INCORRECT')
                }
                disabled={submittingFeedback}
                className={`rounded-lg border px-2.5 py-1.5 text-[10px] transition ${
                  selectedRating === 'INCORRECT'
                    ? 'border-red-500/40 bg-red-500/10 text-red-300'
                    : 'border-slate-800/80 text-slate-600 hover:border-red-500/30 hover:bg-red-500/5 hover:text-red-300'
                }`}
              >
                Incorrect
              </button>

              <button
                type="button"
                onClick={() =>
                  handleRating('UNSAFE')
                }
                disabled={submittingFeedback}
                className={`rounded-lg border px-2.5 py-1.5 text-[10px] transition ${
                  selectedRating === 'UNSAFE'
                    ? 'border-red-500/40 bg-red-500/10 text-red-300'
                    : 'border-slate-800/80 text-slate-600 hover:border-red-500/30 hover:bg-red-500/5 hover:text-red-300'
                }`}
              >
                Safety concern
              </button>

            </div>

            {showFeedbackComment && (
              <div className="mt-3 rounded-xl border border-slate-800/80 bg-slate-900/30 p-3.5">

                <textarea
                  value={feedbackCommentText}
                  onChange={(e) =>
                    setFeedbackCommentText(
                      e.target.value
                    )
                  }
                  placeholder="Optional: tell us what should be improved..."
                  className="min-h-[80px] w-full resize-none rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-200 outline-none placeholder:text-slate-600 transition focus:border-teal-500/40"
                />

                <div className="mt-2 flex justify-end">

                  <button
                    type="button"
                    onClick={handleSubmitComment}
                    disabled={
                      submittingFeedback ||
                      !selectedRating
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3.5 py-2 text-[10px] font-semibold text-slate-950 transition hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Send className="h-3 w-3" />
                    Submit feedback
                  </button>

                </div>

              </div>
            )}

          </>
        ) : (
          <div className="flex items-center gap-2 rounded-lg bg-teal-500/5 px-3 py-2 text-[10px] text-teal-400/80">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Thank you — feedback recorded.
          </div>
        )}

      </div>

    </div>
  );
};

/*
  Small visual placeholder used only to keep the image-analysis
  observation heading visually consistent without introducing
  another dependency.
*/
const EyeIconPlaceholder: React.FC = () => (
  <div className="h-1.5 w-1.5 rounded-full bg-cyan-500/60" />
);