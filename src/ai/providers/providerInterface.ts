export interface GenerateOptions {
  model: string;
  systemInstruction?: string;
  thinkingLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  maxOutputTokens?: number;
  contents: {
    role?: 'user' | 'model';
    parts: Array<
      | { text: string }
      | {
          inlineData: {
            mimeType: string;
            data: string; // base64
          };
        }
    >;
  }[];
}

export interface ProviderResponse {
  text: string;
  model: string;
  finishReason?: string;
}

export interface AIProvider {
  name: string;
  isAvailable(): Promise<{ available: boolean; reason?: string }>;
  generate(options: GenerateOptions): Promise<ProviderResponse>;
}
