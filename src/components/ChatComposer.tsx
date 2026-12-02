import { Loader2, Paperclip, Send, X } from 'lucide-react';
import { useRef, useState } from 'react';

export interface SelectedImageAttachment {
  dataUrl: string;
  mimeType: string;
  name: string;
  category: 'xray' | 'report' | 'leg_photo' | 'other';
}

interface ChatComposerProps {
  isLoading: boolean;
  loadingLabel: string;
  inputValue: string;
  onInputChange: (val: string) => void;
  onSend: (message: string, image?: SelectedImageAttachment) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  textInputRef: React.RefObject<HTMLInputElement | null>;
}

const MAX_CLIENT_BYTES = 8 * 1024 * 1024;

export function ChatComposer({
  isLoading,
  loadingLabel,
  inputValue,
  onInputChange,
  onSend,
  fileInputRef,
  textInputRef,
}: ChatComposerProps) {
  const [attachment, setAttachment] = useState<SelectedImageAttachment | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const internalFileRef = useRef<HTMLInputElement | null>(null);
  const activeFileRef = fileInputRef ?? internalFileRef;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFileError('Please choose a JPEG, PNG, or WebP image file.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_CLIENT_BYTES) {
      setFileError('This image is over 8 MB. Please choose a smaller image.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setFileError('Could not read the selected image.');
        return;
      }
      const lowerName = file.name.toLowerCase();
      const guessedCategory: SelectedImageAttachment['category'] =
        lowerName.includes('xray') || lowerName.includes('x-ray')
          ? 'xray'
          : lowerName.includes('report') || lowerName.includes('scan')
            ? 'report'
            : 'leg_photo';

      setAttachment({
        dataUrl: result,
        mimeType: file.type,
        name: file.name,
        category: guessedCategory,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    const trimmed = inputValue.trim();
    if (!trimmed && !attachment) return;

    const currentAttachment = attachment ?? undefined;
    setAttachment(null);
    setFileError(null);
    onSend(trimmed, currentAttachment);
  };

  return (
    <div className="border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6">
      <div className="mx-auto max-w-4xl">
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="mb-3 flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-900"
          >
            <Loader2 className="h-4 w-4 animate-spin text-blue-700" aria-hidden="true" />
            <span>{loadingLabel}</span>
          </div>
        )}

        {fileError && (
          <div
            role="alert"
            className="mb-3 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-900"
          >
            <span>{fileError}</span>
            <button
              type="button"
              onClick={() => setFileError(null)}
              aria-label="Dismiss file error"
              className="ml-3 rounded-lg p-1 hover:bg-red-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {attachment && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/60 p-3">
            <div className="flex items-center gap-3">
              <img
                src={attachment.dataUrl}
                alt="Preview of selected upload"
                className="h-12 w-12 rounded-lg border border-slate-200 object-cover bg-white"
                referrerPolicy="no-referrer"
              />
              <div>
                <p className="max-w-[200px] truncate text-sm font-semibold text-slate-900 sm:max-w-xs">
                  {attachment.name}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <label htmlFor="image-category-select" className="text-xs font-medium text-slate-600">
                    Type:
                  </label>
                  <select
                    id="image-category-select"
                    value={attachment.category}
                    onChange={(e) =>
                      setAttachment({
                        ...attachment,
                        category: e.target.value as SelectedImageAttachment['category'],
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                  >
                    <option value="xray">X-ray / Scan</option>
                    <option value="report">Medical Report</option>
                    <option value="leg_photo">Leg Photo</option>
                    <option value="other">Other Image</option>
                  </select>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label="Remove attached image"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
          <input
            ref={activeFileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload X-ray, medical report, or leg image"
          />

          <button
            type="button"
            onClick={() => activeFileRef.current?.click()}
            disabled={isLoading}
            aria-label="Attach medical image or report"
            title="Upload X-ray, report, or leg photo"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <Paperclip className="h-5 w-5" aria-hidden="true" />
          </button>

          <label htmlFor="rehabcare-chat-input" className="sr-only">
            Ask about your leg health
          </label>
          <input
            id="rehabcare-chat-input"
            ref={textInputRef}
            type="text"
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder={
              attachment
                ? 'Optional: Add a question about this image...'
                : 'Ask about your leg health, symptoms, or vibration strap...'
            }
            disabled={isLoading}
            className="h-12 min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 text-base text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={isLoading || (!inputValue.trim() && !attachment)}
            aria-label="Send message"
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-blue-700 px-5 text-base font-semibold text-white transition-colors hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap"
          >
            <span className="hidden sm:inline">Send</span>
            <Send className="h-5 w-5" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
