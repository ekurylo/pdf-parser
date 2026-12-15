import * as z from 'zod';
import type { Env } from './env';
import {
  FALLBACK_MAX_TEXT_CHARS,
  MAX_OUTPUT_TOKENS,
  FALLBACK_TIMEOUT_MS,
  PRIMARY_TIMEOUT_MS,
} from '../../src/lib/limits';
import { LLM_JSON_SCHEMA, SYSTEM_PROMPT } from './prompt';

export interface PageImage {
  page: number;
  data: string;
}

export interface ModelInput {
  prompt: string;
  images: PageImage[];
}

export interface Provider {
  model: string;
  supportsImages: boolean;
  maxTextChars: number | null;
  timeoutMs: number;
  generate(input: ModelInput): Promise<string>;
}

// `code` to nasz krótki kod przyczyny (bez treści od dostawcy) — może trafić do odpowiedzi API.
export class ProviderError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

async function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new ProviderError(`${label}: przekroczono czas odpowiedzi`, 'timeout'));
    }, ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

const geminiResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({ parts: z.array(z.object({ text: z.string().optional() })) }).optional(),
        finishReason: z.string().optional(),
      }),
    )
    .min(1),
});

function createGeminiProvider(apiKey: string, model: string): Provider {
  return {
    model,
    supportsImages: true,
    maxTextChars: null,
    timeoutMs: PRIMARY_TIMEOUT_MS,
    async generate({ prompt, images }) {
      const parts: Record<string, unknown>[] = [{ text: prompt }];
      for (const image of images) {
        parts.push({ inline_data: { mime_type: 'image/jpeg', data: image.data } });
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          // Klucz w nagłówku, nie w URL — nie trafi do logów.
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ role: 'user', parts }],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: MAX_OUTPUT_TOKENS,
              responseMimeType: 'application/json',
              responseJsonSchema: LLM_JSON_SCHEMA,
            },
          }),
          signal: AbortSignal.timeout(PRIMARY_TIMEOUT_MS),
        },
      );
      if (!response.ok) {
        throw new ProviderError(
          `Gemini HTTP ${response.status}`,
          response.status === 429 ? 'rate_limited' : `http_${response.status}`,
        );
      }

      const parsed = geminiResponseSchema.safeParse(await response.json());
      if (!parsed.success)
        throw new ProviderError('Gemini: nieoczekiwany kształt odpowiedzi', 'bad_shape');
      const [candidate] = parsed.data.candidates;
      if (candidate?.finishReason === 'MAX_TOKENS') {
        throw new ProviderError('Gemini: odpowiedź ucięta na limicie tokenów', 'cut_off');
      }
      const text = (candidate?.content?.parts ?? []).map((part) => part.text ?? '').join('');
      if (text === '') throw new ProviderError('Gemini: pusta odpowiedź', 'empty');
      return text;
    },
  };
}

const workersAiResponseSchema = z.object({
  response: z.union([z.string(), z.record(z.string(), z.unknown())]),
});

function createWorkersAiProvider(
  ai: NonNullable<Env['AI']>,
  model: string,
  vision: boolean,
): Provider {
  return {
    model,
    supportsImages: vision,
    maxTextChars: FALLBACK_MAX_TEXT_CHARS,
    timeoutMs: FALLBACK_TIMEOUT_MS,
    async generate({ prompt, images }) {
      const content =
        images.length === 0
          ? prompt
          : [
              { type: 'text', text: prompt },
              ...images.map((image) => ({
                type: 'image_url',
                image_url: { url: `data:image/jpeg;base64,${image.data}` },
              })),
            ];
      const raw = await withTimeout(
        ai.run(model, {
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content },
          ],
          max_tokens: MAX_OUTPUT_TOKENS,
          temperature: 0.1,
          response_format: { type: 'json_schema', json_schema: LLM_JSON_SCHEMA },
        }),
        FALLBACK_TIMEOUT_MS,
        'Workers AI',
      );
      const parsed = workersAiResponseSchema.safeParse(raw);
      if (!parsed.success)
        throw new ProviderError('Workers AI: nieoczekiwany kształt odpowiedzi', 'bad_shape');
      const { response } = parsed.data;
      return typeof response === 'string' ? response : JSON.stringify(response);
    },
  };
}

export function createProviders(env: Env): Provider[] {
  const providers: Provider[] = [];
  if (env.GEMINI_API_KEY !== undefined && env.GEMINI_API_KEY !== '') {
    providers.push(createGeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL));
    // Inny model Gemini ma osobną pulę mocy: pomaga, gdy główny odpowiada 503 (przeciążenie).
    const backup = env.GEMINI_BACKUP_MODEL?.trim();
    if (backup !== undefined && backup !== '' && backup !== env.GEMINI_MODEL) {
      providers.push(createGeminiProvider(env.GEMINI_API_KEY, backup));
    }
  }
  if (env.AI !== undefined) {
    providers.push(
      createWorkersAiProvider(env.AI, env.FALLBACK_MODEL, env.FALLBACK_VISION === 'true'),
    );
  }
  return providers;
}
