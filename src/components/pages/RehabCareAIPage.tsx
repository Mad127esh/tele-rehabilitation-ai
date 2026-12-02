import { useEffect, useRef, useState } from 'react';
import { ClientRequestError, sendChatMessage } from '../../api/rehabCareClient.ts';
import { ChatComposer, type SelectedImageAttachment } from '../ChatComposer.tsx';
import { ChatMessage, type ChatThreadItem } from '../ChatMessage.tsx';
import { HapticInfoDrawer } from '../HapticInfoDrawer.tsx';
import { HeaderBar } from '../HeaderBar.tsx';
import { NearbyCarePanel } from '../NearbyCarePanel.tsx';
import { QuickActions } from '../QuickActions.tsx';
import type { UploadedFileAttachment } from '../../types/engine.ts';

interface RehabCareAIPageProps {
  onExitToPortal?: () => void;
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function extractBase64FromDataUrl(dataUrl: string): string {
  const commaIndex = dataUrl.indexOf(',');
  if (commaIndex === -1) {
    return dataUrl.trim();
  }
  return dataUrl.slice(commaIndex + 1).trim();
}

function calculateBase64ByteSize(base64Data: string): number {
  const normalized = base64Data.replace(/\s+/g, '');
  if (!normalized) return 0;

  try {
    return atob(normalized).length;
  } catch {
    const padding = normalized.endsWith('==')
      ? 2
      : normalized.endsWith('=')
        ? 1
        : 0;
    return Math.max(0, Math.floor((normalized.length * 3) / 4) - padding);
  }
}

function mapAttachmentCategory(
  category: SelectedImageAttachment['category'],
): UploadedFileAttachment['fileCategory'] {
  switch (category) {
    case 'report':
      return 'lab_report';
    case 'xray':
    case 'leg_photo':
    case 'other':
    default:
      return 'image';
  }
}

function toUploadedFileAttachment(
  attachment: SelectedImageAttachment,
): UploadedFileAttachment {
  const base64Data = extractBase64FromDataUrl(attachment.dataUrl);
  return {
    id: createId('file'),
    name: attachment.name,
    mimeType: attachment.mimeType,
    sizeBytes: calculateBase64ByteSize(base64Data),
    base64Data,
    fileCategory: mapAttachmentCategory(attachment.category),
  };
}

function getErrorTitle(error: ClientRequestError): string {
  if (error.code === 'NETWORK_FAILURE') {
    return 'Unable to reach the AI server';
  }
  if (error.code === 'INVALID_RESPONSE') {
    return 'Unexpected response from the AI server';
  }
  return "We couldn't complete the AI response.";
}

export function RehabCareAIPage({ onExitToPortal }: RehabCareAIPageProps) {
  const [sessionId, setSessionId] = useState<string>(() => createSessionId());
  const [thread, setThread] = useState<ChatThreadItem[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('Analyzing your concern...');
  const [hapticGuideOpen, setHapticGuideOpen] = useState(false);
  const [nearbyCareState, setNearbyCareState] = useState<{
    open: boolean;
    specialty?: string;
    urgency: 'EMERGENCY' | 'URGENT' | 'ROUTINE';
  }>({ open: false, urgency: 'ROUTINE' });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread, isLoading, nearbyCareState.open]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleSend = async (
    rawText: string,
    attachment?: SelectedImageAttachment,
  ) => {
    const trimmed = rawText.trim();
    const displayText =
      trimmed ||
      (attachment
        ? `Please review this uploaded ${
            attachment.category === 'xray'
              ? 'X-ray/scan'
              : attachment.category === 'report'
                ? 'medical report'
                : 'image'
          }.`
        : '');

    if (!displayText && !attachment) return;

    setNearbyCareState((prev) => ({ ...prev, open: false }));

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const userItem: ChatThreadItem = {
      id: createId('u'),
      role: 'user',
      text: displayText,
      imagePreviewUrl: attachment?.dataUrl,
    };

    setThread((prev) => [...prev, userItem]);
    setInputValue('');
    setIsLoading(true);
    setLoadingLabel(
      attachment ? 'Checking the uploaded image...' : 'Analyzing your concern...',
    );

    const files: UploadedFileAttachment[] = attachment
      ? [toUploadedFileAttachment(attachment)]
      : [];

    try {
      const aiResponse = await sendChatMessage({
        sessionId,
        userMessage: displayText,
        files,
        signal: controller.signal,
      });

      const assistantItem: ChatThreadItem = {
        id: createId('a'),
        role: 'assistant',
        text: aiResponse.answer,
        response: aiResponse,
      };

      setThread((prev) => [...prev, assistantItem]);
    } catch (err) {
      if (err instanceof ClientRequestError && err.status === 499) {
        return;
      }

      const errorDetails: NonNullable<ChatThreadItem['error']> =
        err instanceof ClientRequestError
          ? {
              title: getErrorTitle(err),
              message: err.message,
              code: err.code,
              status: err.status,
            }
          : {
              title: "We couldn't complete the AI response.",
              message:
                err instanceof Error && err.message
                  ? err.message
                  : 'The AI service is temporarily unavailable. No medical answer was generated.',
              code: 'PROVIDER_UNAVAILABLE',
              status: 503,
            };

      const errorItem: ChatThreadItem = {
        id: createId('e'),
        role: 'error',
        text: errorDetails.message,
        error: errorDetails,
        retryPayload: {
          message: displayText,
          image: attachment
            ? {
                dataUrl: attachment.dataUrl,
                mimeType: attachment.mimeType,
                category: attachment.category,
              }
            : undefined,
        },
      };

      setThread((prev) => [...prev, errorItem]);
    } finally {
      if (abortControllerRef.current === controller) {
        setIsLoading(false);
      }
    }
  };

  const handleRetry = (failedItem: ChatThreadItem) => {
    if (!failedItem.retryPayload) return;
    setThread((prev) => prev.filter((item) => item.id !== failedItem.id));
    void handleSend(
      failedItem.retryPayload.message,
      failedItem.retryPayload.image
        ? {
            dataUrl: failedItem.retryPayload.image.dataUrl,
            mimeType: failedItem.retryPayload.image.mimeType ?? 'image/png',
            name: 'Uploaded image',
            category: failedItem.retryPayload.image.category ?? 'other',
          }
        : undefined,
    );
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setThread([]);
    setSessionId(createSessionId());
    setNearbyCareState({ open: false, urgency: 'ROUTINE' });
    setInputValue('');
    setIsLoading(false);
  };

  const handleBack = () => {
    handleReset();
    onExitToPortal?.();
  };

  const latestAssistantResponse = [...thread]
    .reverse()
    .find((item) => item.role === 'assistant' && item.response)?.response;

  const quickNearbySpecialty =
    latestAssistantResponse?.safety.referral.specialty ||
    'Orthopedics & Rehabilitation';

  const quickNearbyUrgency: 'EMERGENCY' | 'URGENT' | 'ROUTINE' =
    latestAssistantResponse?.safety.triageLevel === 'EMERGENCY'
      ? 'EMERGENCY'
      : latestAssistantResponse?.safety.triageLevel === 'URGENT' ||
          (latestAssistantResponse?.safety.redFlagsDetected.length ?? 0) > 0
        ? 'URGENT'
        : 'ROUTINE';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <HeaderBar
        hasMessages={thread.length > 0 || nearbyCareState.open}
        onBackHome={handleBack}
        onResetSession={handleReset}
        onOpenHapticGuide={() => setHapticGuideOpen(true)}
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6 sm:px-6">
        {/* Welcome & Quick Actions */}
        <section className={thread.length === 0 ? 'my-auto py-4' : 'mb-6'}>
          {thread.length === 0 && (
            <div className="mb-6">
              <p className="text-sm font-semibold text-blue-800">
                Leg Health · Safety · Rehabilitation Support
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
                How can I help you today?
              </h1>
              <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-600">
                Ask about leg anatomy, share leg symptoms for safety-checked guidance, upload an
                X-ray or report for clear explanation, or check safe manual vibration strap use.
              </p>
            </div>
          )}

          <QuickActions
            onSelectLegHealth={() => {
              void handleSend('What is the femur?');
            }}
            onSelectUploadReport={() => {
              fileInputRef.current?.click();
            }}
            onSelectAskQuestion={() => {
              setInputValue('I have mild pain in my knee after walking.');
              textInputRef.current?.focus();
            }}
            onSelectNearbyCare={() => {
              setNearbyCareState({
                open: true,
                specialty: quickNearbySpecialty,
                urgency: quickNearbyUrgency,
              });
            }}
          />
        </section>

        {/* Conversation Thread */}
        {thread.length > 0 && (
          <section
            aria-label="Conversation history"
            className="mb-6 space-y-4"
          >
            {thread.map((item) => (
              <ChatMessage
                key={item.id}
                item={item}
                onRetry={handleRetry}
                onOpenNearbyCare={(specialty, urgency) =>
                  setNearbyCareState({
                    open: true,
                    specialty,
                    urgency: urgency ?? 'ROUTINE',
                  })
                }
                onUsePrompt={(q) => {
                  setInputValue('');
                  textInputRef.current?.focus();
                  textInputRef.current?.setAttribute('placeholder', `Reply to: ${q}`);
                }}
              />
            ))}
          </section>
        )}

        {/* Guided Nearby Care Panel */}
        <NearbyCarePanel
          open={nearbyCareState.open}
          defaultSpecialty={nearbyCareState.specialty}
          urgency={nearbyCareState.urgency}
          onClose={() => setNearbyCareState((prev) => ({ ...prev, open: false }))}
        />

        <div ref={threadEndRef} />
      </main>

      <div className="sticky bottom-0 z-20">
        <ChatComposer
          isLoading={isLoading}
          loadingLabel={loadingLabel}
          inputValue={inputValue}
          onInputChange={setInputValue}
          onSend={handleSend}
          fileInputRef={fileInputRef}
          textInputRef={textInputRef}
        />
      </div>

      <HapticInfoDrawer open={hapticGuideOpen} onClose={() => setHapticGuideOpen(false)} />
    </div>
  );
}