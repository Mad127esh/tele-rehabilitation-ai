/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { Activity, ArrowRight, HeartHandshake, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { RehabCareAIPage } from './components/pages/RehabCareAIPage.tsx';

export default function App() {
  const [view, setView] = useState<'ai' | 'portal'>('ai');

  if (view === 'ai') {
    return (
      <RehabCareAIPage
        onExitToPortal={() => {
          window.parent.postMessage(
            { action: 'GO_TO_HOME' },
            'http://127.0.0.1:5000'
          );
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-xl font-bold text-blue-900 whitespace-nowrap shrink-0">
            RehabCare
          </span>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 sm:flex">
            <a href="#support" className="hover:text-blue-800 whitespace-nowrap shrink-0">
              Leg Support
            </a>
            <a href="#hardware" className="hover:text-blue-800 whitespace-nowrap shrink-0">
              Wearable Strap
            </a>
            <a href="#safety" className="hover:text-blue-800 whitespace-nowrap shrink-0">
              Safety First
            </a>
          </nav>
          <button
            type="button"
            onClick={() => setView('ai')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <span>Open RehabCare AI</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <section className="rounded-2xl border border-blue-200 bg-white p-8 sm:p-10">
          <p className="text-sm font-semibold text-blue-700">Tele-Rehabilitation System</p>
          <h1 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
            Safe, elderly-friendly leg health guidance and rehabilitation support
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">
            RehabCare combines educational leg-health support, medical report explanations, manual
            haptic strap safety guidance, and real nearby hospital discovery when in-person care is
            needed.
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => setView('ai')}
              className="inline-flex min-h-[52px] items-center gap-2.5 rounded-xl bg-blue-700 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-blue-800"
            >
              <span>Launch RehabCare AI Assistant</span>
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </section>

        <section id="support" className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <Activity className="h-6 w-6 text-blue-700" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Leg Health &amp; Symptoms</h2>
            <p className="mt-2 text-base leading-relaxed text-slate-600">
              Clear answers about leg anatomy, gentle self-care considerations, and safety warning
              signs without false diagnoses.
            </p>
          </div>

          <div id="hardware" className="rounded-2xl border border-slate-200 bg-white p-6">
            <ShieldCheck className="h-6 w-6 text-blue-700" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Manual Haptic Strap Safety</h2>
            <p className="mt-2 text-base leading-relaxed text-slate-600">
              Guidance tailored for the manual ON/OFF wearable strap—never claiming remote control
              or automatic approval over painful areas.
            </p>
          </div>

          <div id="safety" className="rounded-2xl border border-slate-200 bg-white p-6">
            <HeartHandshake className="h-6 w-6 text-blue-700" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Verified Nearby Care</h2>
            <p className="mt-2 text-base leading-relaxed text-slate-600">
              Real hospital and clinic search using your chosen location and budget preference, with
              urgent care prioritized automatically.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
