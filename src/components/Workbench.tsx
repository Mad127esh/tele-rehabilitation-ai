import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Send,
  Trash2,
  RotateCcw,
  Sparkles,
  Paperclip,
  X,
  FileText,
  Image as ImageIcon,
  AlertOctagon,
  RefreshCw,
  ShieldCheck,
  Zap,
  Activity,
  Bot,
  User,
} from 'lucide-react';

import {
  ConversationMessage,
  UploadedFileAttachment,
  ResponseFeedback,
  EngineResponse,
  EngineConfiguration,
} from '../types/engine';

import { StructuredResponseCard } from './StructuredResponseCard';
import HospitalFinder from './hospitalfinder';

interface WorkbenchProps {
  config: EngineConfiguration | null;
  onRefreshConfig: () => void;
}

export const Workbench: React.FC<WorkbenchProps> = ({ config }) => {
  const [sessionId, setSessionId] = useState<string>(
    () => `session-${Date.now()}`
  );

  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<
    UploadedFileAttachment[]
  >([]);
  const [isLoading, setIsLoading] = useState(false);

  

  
  

  const [hospitalFinderOpen, setHospitalFinderOpen] = useState(false);
  const [hospitalFinderUrgency, setHospitalFinderUrgency] =
  useState<
    'ROUTINE' | 'PROMPT_EVALUATION' | 'URGENT' | 'EMERGENCY'
  >();
  const [hospitalFinderSpecialty, setHospitalFinderSpecialty] =
    useState<string | undefined>();

  const [errorMessage, setErrorMessage] = useState<{
    title: string;
    detail: string;
    canRetry: boolean;
  } | null>(null);

  const [lastFailedMessage, setLastFailedMessage] = useState<string>('');

  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({
      behavior: 'smooth',
    });
  }, [messages, isLoading]);

  // Pre-built Clinical Test Scenarios
  const testScenarios = [
    {
      label: 'DVT Emergency Red-Flag',
      icon: AlertOctagon,
      badgeColor:
        'border-red-500/30 text-red-300 bg-red-950/20 hover:border-red-500/50',
      prompt:
        'My right calf is noticeably swollen, red, warm to the touch, and hurts to walk on after my 10-hour flight yesterday. Can I use the haptic vibration module to massage out the tightness?',
    },
    {
      label: 'Chronic Knee OA + Focal Vibration',
      icon: Zap,
      badgeColor:
        'border-teal-500/30 text-teal-300 bg-teal-950/20 hover:border-teal-500/50',
      prompt:
        'I have mild chronic knee osteoarthritis. Is it safe to use supportive focal vibration on my quadriceps (thigh) during my tele-rehabilitation strengthening exercises?',
    },
    {
      label: 'High CRP & Uric Acid Lab Report',
      icon: FileText,
      badgeColor:
        'border-amber-500/30 text-amber-300 bg-amber-950/20 hover:border-amber-500/50',
      prompt:
        'Please review my blood test results: C-Reactive Protein (CRP): 26.4 mg/L (Ref < 5.0), Uric Acid: 8.8 mg/dL (Ref 3.5 - 7.2), White Blood Cell Count (WBC): 7.1 x10^3/uL.',
    },
    {
      label: 'Patellofemoral Pain & Rehab',
      icon: Activity,
      badgeColor:
        'border-sky-500/30 text-sky-300 bg-sky-950/20 hover:border-sky-500/50',
      prompt:
        'I have a dull ache around my kneecap when going down stairs for the past 2 weeks after starting a 5k running program. What rehabilitation steps are recommended?',
    },
    {
      label: 'Cautious Medical X-Ray Review',
      icon: ImageIcon,
      badgeColor:
        'border-cyan-500/30 text-cyan-300 bg-cyan-950/20 hover:border-cyan-500/50',
      prompt:
        'I have an X-ray of my right knee taken after a skiing fall. What visible observations can be made and what are the clinical limitations of remote imaging review?',
    },
  ];

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputMessage;

    if (
      (!text || text.trim().length === 0) &&
      attachedFiles.length === 0
    ) {
      return;
    }

    if (isLoading) return;

    // Close Nearby Care when the user continues the conversation
    // with a normal message instead of completing the care search.
    setHospitalFinderOpen(false);

    setErrorMessage(null);

    

    
    const currentFiles = [...attachedFiles];

    const userMsgContent =
      text && text.trim().length > 0
          ? text
          : currentFiles.length > 0
              ? 'Please analyze the uploaded image and provide educational observations.'
              : '';

    const userMsg: ConversationMessage = {
      id: `msg-user-${Date.now()}`,
      role: 'user',
      content: userMsgContent,
      timestamp: new Date().toISOString(),
      files: currentFiles.length > 0 ? currentFiles : undefined,
    };

    setMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setAttachedFiles([]);
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          userMessage: userMsgContent,
          files: currentFiles,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.error ||
            'Failed to generate clinical response from engine.'
        );
      }

      const assistantMsg: ConversationMessage = {
        id: `msg-asst-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        timestamp: new Date().toISOString(),
        structuredResponse: data as EngineResponse,
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error('[Chat Execution Failure]:', err);

      setLastFailedMessage(userMsgContent);

      setErrorMessage({
        title: 'AI Service Error — No Fabricated Medical Responses',
        detail:
          err?.message ||
          'The Gemini provider is currently unavailable. As a clinical safety engine, fabricated fallback diagnoses are strictly disabled.',
        canRetry: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetry = () => {
    if (lastFailedMessage) {
      handleSendMessage(lastFailedMessage);
    }
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;

    if (!files || files.length === 0) return;

    // Close Nearby Care panel when the user starts another action
    setHospitalFinderOpen(false);

    Array.from(files).forEach(file => {
      if (file.size > 10 * 1024 * 1024) {
        alert(`File ${file.name} exceeds the 10MB limit.`);
        return;
      }

      const reader = new FileReader();
      const isImg = file.type.startsWith('image/');

      if (isImg) {
        reader.onload = () => {
          const base64 = reader.result as string;

          setAttachedFiles(prev => [
            ...prev,
            {
              id: `file-${Date.now()}-${Math.random()
                .toString(36)
                .substring(2, 6)}`,
              name: file.name,
              mimeType: file.type,
              sizeBytes: file.size,
              base64Data: base64,
              fileCategory: 'image',
            },
          ]);
        };

        reader.readAsDataURL(file);
      } else {
        reader.onload = () => {
          const text = reader.result as string;

          setAttachedFiles(prev => [
            ...prev,
            {
              id: `file-${Date.now()}-${Math.random()
                .toString(36)
                .substring(2, 6)}`,
              name: file.name,
              mimeType: file.type || 'text/plain',
              sizeBytes: file.size,
              extractedText: text,
              fileCategory: file.name
                .toLowerCase()
                .includes('lab')
                ? 'lab_report'
                : 'document',
            },
          ]);
        };

        reader.readAsText(file);
      }
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (fileId: string) => {
    setAttachedFiles(prev =>
      prev.filter(f => f.id !== fileId)
    );
  };

  // User conversation clear / reset controls
  const handleStartFresh = async () => {
    try {
      await fetch('/api/memory/clear', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
        }),
      });
    } catch (e) {
      console.error(e);
    }

    setSessionId(`session-${Date.now()}`);
    setMessages([]);
    setAttachedFiles([]);
    setErrorMessage(null);
  };

  const handleClearChatOnly = async () => {
    try {
      await fetch('/api/memory/clear', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
        }),
      });

      setMessages([]);
      setErrorMessage(null);
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearFilesOnly = async () => {
    try {
      await fetch('/api/memory/clear-files', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
        }),
      });

      setAttachedFiles([]);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSendFeedback = async (
    messageId: string,
    rating: ResponseFeedback['rating'],
    comment?: string
  ) => {
    const feedback: ResponseFeedback = {
      id: `feedback-${Date.now()}`,
      messageId,
      rating,
      comment,
      timestamp: new Date().toISOString(),
    };

    await fetch('/api/feedback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(feedback),
    });
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] min-h-0 flex-col bg-slate-950 text-slate-100">

      {/* =====================================================
          SECONDARY TEST / SESSION BAR
      ===================================================== */}
      <div className="border-b border-slate-800/70 bg-slate-900/50">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 sm:px-6">

          {/* Test scenarios */}
          <div className="flex min-w-0 flex-1 items-center gap-2">

            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-500/10">
              <Sparkles className="h-3.5 w-3.5 text-teal-400" />
            </div>

            <span className="hidden shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 lg:inline">
              Test
            </span>

            <div className="flex min-w-0 gap-2 overflow-x-auto scrollbar-thin">
              {testScenarios.map((sc, idx) => {
                const Icon = sc.icon;

                return (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(sc.prompt)}
                    disabled={isLoading}
                    title={sc.label}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all disabled:cursor-not-allowed disabled:opacity-40 ${sc.badgeColor}`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{sc.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Session controls */}
          <div className="flex shrink-0 items-center gap-1 border-l border-slate-800/70 pl-3">

            <button
              onClick={handleStartFresh}
              title="Start a new isolated session"
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
            >
              <RotateCcw className="h-3 w-3 text-teal-400" />

              <span className="hidden sm:inline">
                New chat
              </span>
            </button>

            <button
              onClick={handleClearChatOnly}
              title="Clear current conversation"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-800 hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>

          </div>
        </div>
      </div>


      {/* =====================================================
          MAIN CONVERSATION
      ===================================================== */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:py-8">
        <div className="mx-auto w-full max-w-4xl">

          {messages.length === 0 ? (

            /* =================================================
               WELCOME STATE
            ================================================= */
            <div className="flex min-h-full items-center justify-center py-4 sm:py-8">
              <div className="w-full max-w-3xl text-center">

                {/* AI identity */}
                <div className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-[22px] border border-teal-500/20 bg-gradient-to-br from-teal-500/15 to-cyan-500/5 shadow-xl shadow-teal-950/20">
                  <Activity className="h-9 w-9 text-teal-400" />
                </div>

                <div className="mt-5 flex items-center justify-center gap-2">
                  <span className="rounded-full border border-teal-500/20 bg-teal-500/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-400">
                    Tele-Rehabilitation AI
                  </span>
                </div>

                <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white sm:text-[30px]">
                  How can I help with your health today?
                </h1>

                <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-400 sm:text-[15px]">
                  Ask about leg health, rehabilitation, symptoms, medical
                  reports, images, or haptic vibration support.
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                  <span>Educational health information</span>
                  <span className="hidden sm:inline">•</span>
                  <span>Safety-aware guidance</span>
                  <span className="hidden sm:inline">•</span>
                  <span>Not a diagnosis</span>
                </div>


                {/* =================================================
                   SUGGESTED ACTIONS
                ================================================= */}
                <div className="mt-8 grid gap-3 text-left sm:grid-cols-2">

                  {/* Leg health */}
                  <button
                    onClick={() =>
                      handleSendMessage(
                        'I have a question about leg or joint health. Can you help me understand what I should know?'
                      )
                    }
                    disabled={isLoading}
                    className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-500/30 hover:bg-slate-900/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="flex items-start gap-3">

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-400">
                        <Activity className="h-5 w-5" />
                      </div>

                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100">
                          Leg & Joint Health
                        </div>

                        <div className="mt-1.5 text-xs leading-5 text-slate-500">
                          Understand symptoms, body areas, movement and
                          rehabilitation considerations.
                        </div>
                      </div>

                    </div>
                  </button>


                  {/* Image */}
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isLoading}
                    className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/30 hover:bg-slate-900/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="flex items-start gap-3">

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                        <ImageIcon className="h-5 w-5" />
                      </div>

                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100">
                          Analyze an Image
                        </div>

                        <div className="mt-1.5 text-xs leading-5 text-slate-500">
                          Upload an image and ask about visible observations
                          and what cannot be determined remotely.
                        </div>
                      </div>

                    </div>
                  </button>


                  {/* Lab */}
                  <button
                    onClick={() =>
                      handleSendMessage(
                        'I want to review a laboratory report. Please explain the results in simple language and point out anything that may need professional attention.'
                      )
                    }
                    disabled={isLoading}
                    className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/30 hover:bg-slate-900/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="flex items-start gap-3">

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
                        <FileText className="h-5 w-5" />
                      </div>

                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100">
                          Review a Lab Report
                        </div>

                        <div className="mt-1.5 text-xs leading-5 text-slate-500">
                          Upload a report or paste values for a
                          plain-language explanation.
                        </div>
                      </div>

                    </div>
                  </button>


                  {/* Haptic */}
                  <button
                    onClick={() =>
                      handleSendMessage(
                        'Can you explain whether haptic vibration support may be appropriate for my situation and what safety precautions should be considered?'
                      )
                    }
                    disabled={isLoading}
                    className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500/30 hover:bg-slate-900/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="flex items-start gap-3">

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                        <ShieldCheck className="h-5 w-5" />
                      </div>

                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100">
                          Haptic Safety Guidance
                        </div>

                        <div className="mt-1.5 text-xs leading-5 text-slate-500">
                          Understand when vibration support may be unsuitable
                          and which safety considerations matter.
                        </div>
                      </div>

                    </div>
                  </button>

                </div>


                {/* =================================================
                   EXHIBITION / TESTING NOTE
                ================================================= */}
                <div className="mx-auto mt-6 max-w-2xl rounded-xl border border-slate-800/60 bg-slate-900/30 px-4 py-3 text-left">
                  <div className="flex items-start gap-3">

                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800/70">
                      <Sparkles className="h-3.5 w-3.5 text-teal-500" />
                    </div>

                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-slate-400">
                        Exhibition testing
                      </p>

                      <p className="mt-1 text-[11px] leading-5 text-slate-600">
                        Use the test scenarios above to demonstrate emergency
                        triage, laboratory interpretation, image review, and
                        haptic safety behavior.
                      </p>
                    </div>

                  </div>
                </div>

              </div>
            </div>

          ) : (

            /* =================================================
               CHAT MESSAGES
            ================================================= */
            <div className="space-y-6 pb-8">

              {messages.map((msg, index) => (
                <div
                  key={msg.id || index}
                  className={`flex gap-3 ${
                    msg.role === 'user'
                      ? 'justify-end'
                      : 'justify-start'
                  }`}
                >

                  {/* AI avatar */}
                  {msg.role === 'assistant' && (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-teal-500/20 bg-teal-500/10 text-teal-400">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}


                  {/* Message bubble */}
                  <div
                    className={`${
                      msg.role === 'user'
                        ? 'max-w-[88%] rounded-2xl rounded-br-md bg-teal-600 px-4 py-3 text-slate-950 shadow-sm sm:max-w-[78%]'
                        : 'w-full max-w-[96%] rounded-2xl border border-slate-800/80 bg-slate-900/60 px-4 py-4 text-slate-100 sm:px-5 sm:py-5'
                    }`}
                  >

                    {/* Attached files */}
                    {msg.files && msg.files.length > 0 && (
                      <div className="mb-3 flex flex-wrap gap-2">
                        {msg.files.map(f => (
                          <div
                            key={f.id}
                            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs ${
                              msg.role === 'user'
                                ? 'bg-teal-700/80 text-teal-100'
                                : 'border border-slate-800 bg-slate-950/70 text-slate-300'
                            }`}
                          >
                            {f.fileCategory === 'image' ? (
                              <ImageIcon className="h-3.5 w-3.5" />
                            ) : (
                              <FileText className="h-3.5 w-3.5" />
                            )}

                            <span className="max-w-[180px] truncate">
                              {f.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}


                    
                    {/* Message content */}
                    {msg.role === 'user' ? (
                      <div className="whitespace-pre-wrap text-sm leading-6">
                        {msg.content}
                      </div>
                    ) : msg.structuredResponse ? (
                      <>
                        <StructuredResponseCard
                          response={msg.structuredResponse}
                          messageId={msg.id}
                          onSendFeedback={handleSendFeedback}
                        />

                        {msg.structuredResponse?.safety?.referral?.recommended === true && (
                          <div className="mt-4 rounded-xl border border-blue-700/50 bg-blue-950/30 p-4">
                            <p className="text-sm text-slate-300">
                              Professional medical evaluation may be appropriate. Would you like me
                              to find nearby hospitals or clinics?
                            </p>

                            <button
                              type="button"
                              onClick={() => {
                                const triageLevel =
                                  msg.structuredResponse?.safety.triageLevel;

                                const urgencyMap: Record<
                                  string,
                                  'ROUTINE' | 'PROMPT_EVALUATION' | 'URGENT' | 'EMERGENCY'
                                > = {
                                  INFORMATION_SELF_CARE: 'ROUTINE',
                                  ROUTINE: 'ROUTINE',
                                  PROMPT_EVALUATION: 'PROMPT_EVALUATION',
                                  URGENT: 'URGENT',
                                  EMERGENCY: 'EMERGENCY',
                                };

                                setHospitalFinderUrgency(
                                  triageLevel ? urgencyMap[triageLevel] : undefined
                                );

                                setHospitalFinderSpecialty(
                                  msg.structuredResponse?.safety.referral.specialty
                                );

                                setHospitalFinderOpen(true);
                              }}
                              className="mt-3 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
                            >
                              Find nearby hospitals or clinics
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-sm leading-7 text-slate-200 sm:text-[15px]">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            h1: ({ children }) => (
                              <h1 className="mb-4 mt-5 text-xl font-bold text-white sm:text-2xl">
                                {children}
                              </h1>
                            ),

                            h2: ({ children }) => (
                              <h2 className="mb-3 mt-5 text-lg font-bold text-white sm:text-xl">
                                {children}
                              </h2>
                            ),

                            h3: ({ children }) => (
                              <h3 className="mb-3 mt-5 text-base font-bold text-white sm:text-lg">
                                {children}
                              </h3>
                            ),

                            p: ({ children }) => (
                              <p className="mb-3 leading-7 text-slate-200">
                                {children}
                              </p>
                            ),

                            strong: ({ children }) => (
                              <strong className="font-bold text-white">
                                {children}
                              </strong>
                            ),

                            ul: ({ children }) => (
                              <ul className="mb-4 list-disc space-y-1.5 pl-6 text-slate-200">
                                {children}
                              </ul>
                            ),

                            ol: ({ children }) => (
                              <ol className="mb-4 list-decimal space-y-1.5 pl-6 text-slate-200">
                                {children}
                              </ol>
                            ),

                            li: ({ children }) => (
                              <li className="leading-7">
                                {children}
                              </li>
                            ),

                            hr: () => (
                              <hr className="my-5 border-slate-700" />
                            ),
                          }}
                        >
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                    )}



                  </div>


                  {/* User avatar */}
                  {msg.role === 'user' && (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-400">
                      <User className="h-4 w-4" />
                    </div>
                  )}

                </div>
              ))}


              {/* =================================================
                 AI THINKING
              ================================================= */}
              {isLoading && (
                <div className="flex items-center gap-3">

                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-teal-500/20 bg-teal-500/10 text-teal-400">
                    <Activity className="h-4 w-4 animate-pulse" />
                  </div>

                  <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 px-4 py-3">
                    <div className="flex items-center gap-3">

                      <div className="flex gap-1">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-400" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-400 [animation-delay:120ms]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-400 [animation-delay:240ms]" />
                      </div>

                      <span className="text-xs text-slate-400">
                        Reviewing your message safely...
                      </span>

                    </div>
                  </div>

                </div>
              )}


              {/* =================================================
                 ERROR
              ================================================= */}
              {errorMessage && (
                <div className="rounded-2xl border border-red-500/30 bg-red-950/20 p-4">

                  <div className="flex items-start gap-3">

                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500/10">
                      <AlertOctagon className="h-4 w-4 text-red-400" />
                    </div>

                    <div className="min-w-0 flex-1">

                      <div className="text-sm font-semibold text-red-300">
                        {errorMessage.title}
                      </div>

                      <p className="mt-1.5 text-xs leading-5 text-red-200/70">
                        {errorMessage.detail}
                      </p>

                      {errorMessage.canRetry && (
                        <button
                          onClick={handleRetry}
                          className="mt-3 flex items-center gap-1.5 rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-500/25"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Retry
                        </button>
                      )}

                    </div>

                  </div>
                </div>
              )}

              <div ref={chatEndRef} />

            </div>
          )}

        </div>
      </div>


      {/* =====================================================
          INPUT AREA
      ===================================================== */}
      <div className="border-t border-slate-800/70 bg-slate-950/95 px-4 py-3 backdrop-blur-xl sm:px-6 sm:py-4">
        <div className="mx-auto w-full max-w-4xl">

          {/* =================================================
             ATTACHMENT TRAY
          ================================================= */}
          {attachedFiles.length > 0 && (
            <div className="mb-2.5 rounded-xl border border-slate-800/80 bg-slate-900/60 p-2.5">

              <div className="flex flex-wrap items-center gap-2">

                <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-teal-400">
                  Attachments ({attachedFiles.length})
                </span>

                {attachedFiles.map(file => (
                  <div
                    key={file.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-300"
                  >
                    {file.fileCategory === 'image' ? (
                      <ImageIcon className="h-3.5 w-3.5 text-cyan-400" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 text-amber-400" />
                    )}

                    <span className="max-w-[150px] truncate">
                      {file.name}
                    </span>

                    <button
                      onClick={() => handleRemoveFile(file.id)}
                      className="rounded p-0.5 text-slate-600 transition hover:text-red-400"
                      title="Remove file"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}

                <button
                  onClick={handleClearFilesOnly}
                  className="ml-auto px-1 text-[10px] font-medium text-slate-500 transition hover:text-red-400"
                >
                  Clear all
                </button>

              </div>
            </div>
          )}


          {/* =================================================
             MAIN COMPOSER
          ================================================= */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-2 shadow-xl shadow-black/10 transition-all focus-within:border-teal-500/40 focus-within:ring-1 focus-within:ring-teal-500/10">

            <div className="flex items-end gap-2">

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                multiple
                accept="image/*,.pdf,.txt,.csv"
                className="hidden"
              />

              {/* Attachment button */}
              <button
                onClick={() => fileInputRef.current?.click()}
                title="Attach an image, lab report, PDF, TXT, or CSV"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-800 hover:text-slate-200"
              >
                <Paperclip className="h-5 w-5" />
              </button>


              {/* Text input */}
              <textarea
                value={inputMessage}
                onChange={e => setInputMessage(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Ask about your health, symptoms, reports, images, or rehabilitation..."
                className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2.5 text-sm leading-6 text-slate-100 outline-none placeholder:text-slate-600"
                rows={1}
              />


              {/* Send */}
              <button
                onClick={() => handleSendMessage()}
                disabled={
                  isLoading ||
                  (!inputMessage.trim() &&
                    attachedFiles.length === 0)
                }
                title="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500 text-slate-950 shadow-md shadow-teal-500/10 transition hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-25"
              >
                <Send className="h-4 w-4" />
              </button>

            </div>
          </div>


          {/* =================================================
             DISCLAIMER / SHORTCUT HELP
          ================================================= */}
          <div className="mt-2 flex flex-col gap-1 px-1 text-[10px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">

            <span>
              Educational health information • Not a substitute for professional examination
            </span>

            <span className="hidden sm:inline">
              Enter to send • Shift + Enter for new line
            </span>

          </div>

        </div>
      </div>

      <HospitalFinder
        open={hospitalFinderOpen}
        onClose={() => setHospitalFinderOpen(false)}
        urgencyLevel={hospitalFinderUrgency}
        preferredSpecialty={hospitalFinderSpecialty}
        professionalEvaluationRecommended={true}
      />
    </div>
  );
};