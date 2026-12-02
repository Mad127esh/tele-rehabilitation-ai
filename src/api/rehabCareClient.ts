
import type { EngineResponse, UploadedFileAttachment } from '../types/engine.ts';

export class ClientRequestError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ClientRequestError';
    this.status = status;
    this.code = code;
  }
}

export interface ChatRequest {
  sessionId: string;
  userMessage: string;
  files?: UploadedFileAttachment[];
  signal?: AbortSignal;
}

export interface ChatResponse extends EngineResponse {
  sessionId: string;
}

export async function sendChatMessage(
  params: ChatRequest,
): Promise<ChatResponse> {
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: params.sessionId,
        userMessage: params.userMessage,
        files: params.files ?? [],
      }),
      signal: params.signal,
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new ClientRequestError(
        data?.message || data?.error || 'The AI service could not complete the request.',
        res.status,
        data?.code || 'AI_SERVICE_ERROR',
      );
    }

    if (
      !data ||
      typeof data.answer !== 'string' ||
      typeof data.sessionId !== 'string' ||
      !data.safety ||
      !data.metadata
    ) {
      throw new ClientRequestError(
        'The server returned an unexpected response.',
        502,
        'INVALID_RESPONSE',
      );
    }

    return data as ChatResponse;
  } catch (err) {
    if (err instanceof ClientRequestError) {
      throw err;
    }

    if (err instanceof Error && err.name === 'AbortError') {
      throw new ClientRequestError(
        'The request was cancelled.',
        499,
        'REQUEST_CANCELLED',
      );
    }

    throw new ClientRequestError(
      'Unable to reach the AI server. Check that the server is running.',
      502,
      'NETWORK_FAILURE',
    );
  }
}
