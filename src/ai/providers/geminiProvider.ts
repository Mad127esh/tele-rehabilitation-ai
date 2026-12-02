import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { AIProvider, GenerateOptions, ProviderResponse } from './providerInterface';

export class GeminiProvider implements AIProvider {
  public readonly name = 'Google Gemini Provider';
  private aiClient: GoogleGenAI | null = null;
  private apiKey: string | undefined;

  constructor() {
    // API key is loaded lazily in generate(), after environment setup.
  }

  public async isAvailable(): Promise<{ available: boolean; reason?: string }> {
    const key = process.env.GEMINI_API_KEY || this.apiKey;
    if (!key) {
      return {
        available: false,
        reason: 'GEMINI_API_KEY is not set in environment or Secrets panel.',
      };
    }
    return { available: true };
  }

  public async generate(options: GenerateOptions): Promise<ProviderResponse> {
    const key = process.env.GEMINI_API_KEY || this.apiKey;
    if (!key) {
      throw new Error(
        'GEMINI_API_KEY is missing. Please configure GEMINI_API_KEY in the environment or Settings > Secrets panel.'
      );
    }

    // Lazy instantiate if env changed
    if (!this.aiClient || this.apiKey !== key) {
      this.apiKey = key;
      this.aiClient = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          timeout: 90000,
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }

    // Map thinking level if supported
    let thinkingLevelEnum: ThinkingLevel | undefined;
    if (options.thinkingLevel === 'HIGH') {
      thinkingLevelEnum = ThinkingLevel.HIGH;
    } else if (options.thinkingLevel === 'LOW') {
      thinkingLevelEnum = ThinkingLevel.LOW;
    } else if (options.thinkingLevel === 'MEDIUM') {
      thinkingLevelEnum = ThinkingLevel.MEDIUM;
    }

    const model = options.model || 'gemini-3.6-flash';
    let lastError: any = null;

    // Retry up to 3 times on transient spikes (503 / 429)
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const contentsPayload = options.contents.map(c => ({
          role: c.role || 'user',
          parts: c.parts,
        }));

        const configPayload: Record<string, unknown> = {};
        if (options.systemInstruction) {
          configPayload.systemInstruction = options.systemInstruction;
        }
        if (thinkingLevelEnum) {
          configPayload.thinkingConfig = {
            thinkingLevel: thinkingLevelEnum,
          };
        }

        if (options.maxOutputTokens) {
          configPayload.maxOutputTokens = options.maxOutputTokens;
        }

        const geminiStart = Date.now();

        const response = await this.aiClient.models.generateContent({
          model,
          contents: contentsPayload,
          config: configPayload,
        });

        console.log(
          `[Gemini] Response time: ${Date.now() - geminiStart} ms`
        );

        const responseText = response.text;
        if (!responseText) {
          throw new Error('Gemini API returned an empty text response.');
        }

        return {
          text: responseText,
          model,
        };
      } catch (error: any) {
        lastError = error;
        const msg = error?.message || String(error);
        
        const isTransient =
          msg.includes('503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('fetch failed') ||
          msg.includes('ECONNRESET') ||
          msg.includes('ETIMEDOUT') ||
          msg.includes('ENOTFOUND');

        if (isTransient && attempt < 1) {
          // Retry transient provider/network failures
          const delayMs = 800 * (attempt + 1);
          await new Promise(res => setTimeout(res, delayMs));
          continue;
        }

        break;
      }
    }

    const errorMessage = lastError?.message || String(lastError);
    const isRateLimit = errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED');
    const isAuthError = errorMessage.includes('403') || errorMessage.includes('API_KEY_INVALID') || errorMessage.includes('PERMISSION_DENIED');
    const isUnavailable =
      errorMessage.includes('503') ||
      errorMessage.includes('UNAVAILABLE') ||
      errorMessage.includes('fetch failed') ||
      errorMessage.includes('ECONNRESET') ||
      errorMessage.includes('ETIMEDOUT') ||
      errorMessage.includes('ENOTFOUND');

    let userFacingError = `Gemini Provider Error: ${errorMessage}`;
    if (isAuthError) {
      userFacingError = 'AI Service Authentication Error: The Gemini API key is invalid or lacks necessary permissions. Please check your key in Settings > Secrets.';
    } else if (isRateLimit) {
      userFacingError = 'AI Service Rate Limit Exceeded (429): Quota exhausted. Please retry in a few moments or use a billing-enabled API key.';
    } else if (isUnavailable) {
      userFacingError =
        'AI Service Temporarily Unavailable: The connection to Gemini failed temporarily. Please click Retry in a few seconds.';
    }

    const err = new Error(userFacingError);
    (err as any).originalError = lastError;
    throw err;
  }
}

export const geminiProvider = new GeminiProvider();

console.log('[Gemini] Provider initialized. API key will be checked when a request arrives.');
