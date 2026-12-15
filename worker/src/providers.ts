import * as z from 'zod';
import type { Env } from './env';
import {
  FALLBACK_MAX_TEXT_CHARS,
  MAX_OUTPUT_TOKENS,
  PROVIDER_TIMEOUT_MS,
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
  /** Identyfikator modelu zapisywany w wyniku (pole meta.model). */
  model: string;
  supportsImages: boolean;
  /** Ile znaków tekstu dokumentu przyjmuje model; null = bez dodatkowego limitu. */
  maxTextChars: number | null;
  /** Zwraca surowy tekst odpowiedzi modelu (oczekujemy JSON). Rzuca błąd przy awarii transportu. */
  generate(input: ModelInput): Promise<string>;
}

/**
 * Awaria transportu u dostawcy. `rateLimited` = dostawca odpowiedział 429 (wyczerpany
 * darmowy limit): ponawianie u tego samego dostawcy tylko spaliłoby kolejną próbę.
 * Komunikat jest wewnętrzny — nie trafia do odpowiedzi API.
 */
export class ProviderError extends Error {
  readonly rateLimited: boolean;

  constructor(message: string, rateLimited = false) {
    super(message);
    this.rateLimited = rateLimited;
  }
}

/** Promise.race z limitem czasu; timer jest zawsze sprzątany. */
async function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new ProviderError(`${label}: przekroczono czas odpowiedzi`));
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
    async generate({ prompt, images }) {
      const parts: Record<string, unknown>[] = [{ text: prompt }];
      for (const image of images) {
        parts.push({ inline_data: { mime_type: 'image/jpeg', data: image.data } });
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          // Klucz idzie w nagłówku, nie w adresie URL — nie trafi do logów.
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
          signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
        },
      );
      if (!response.ok) {
        throw new ProviderError(`Gemini HTTP ${response.status}`, response.status === 429);
      }

      const parsed = geminiResponseSchema.safeParse(await response.json());
      if (!parsed.success) throw new ProviderError('Gemini: nieoczekiwany kształt odpowiedzi');
      const [candidate] = parsed.data.candidates;
      // Ucięta odpowiedź to nie „zły JSON" od modelu, tylko za mały limit — nie ma czego poprawiać.
      if (candidate?.finishReason === 'MAX_TOKENS') {
        throw new ProviderError('Gemini: odpowiedź ucięta na limicie tokenów');
      }
      const text = (candidate?.content?.parts ?? []).map((part) => part.text ?? '').join('');
      if (text === '') throw new ProviderError('Gemini: pusta odpowiedź');
      return text;
    },
  };
}

const workersAiResponseSchema = z.object({
  response: z.union([z.string(), z.record(z.string(), z.unknown())]),
});

function createWorkersAiProvider(ai: NonNullable<Env['AI']>, model: string): Provider {
  return {
    model,
    supportsImages: false,
    maxTextChars: FALLBACK_MAX_TEXT_CHARS,
    async generate({ prompt }) {
      // Tekst dokumentu jest już przycięty w buildUserPrompt (przed opakowaniem w znaczniki),
      // więc tu prompt przekazujemy w całości.
      const raw = await withTimeout(
        ai.run(model, {
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt },
          ],
          max_tokens: MAX_OUTPUT_TOKENS,
          temperature: 0.1,
          response_format: { type: 'json_schema', json_schema: LLM_JSON_SCHEMA },
        }),
        PROVIDER_TIMEOUT_MS,
        'Workers AI',
      );
      const parsed = workersAiResponseSchema.safeParse(raw);
      if (!parsed.success) throw new ProviderError('Workers AI: nieoczekiwany kształt odpowiedzi');
      const { response } = parsed.data;
      return typeof response === 'string' ? response : JSON.stringify(response);
    },
  };
}

/** Lista dostawców w kolejności użycia: najpierw główny, potem zapasowy. */
export function createProviders(env: Env): Provider[] {
  const providers: Provider[] = [];
  if (env.GEMINI_API_KEY !== undefined && env.GEMINI_API_KEY !== '') {
    providers.push(createGeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL));
  }
  if (env.AI !== undefined) {
    providers.push(createWorkersAiProvider(env.AI, env.FALLBACK_MODEL));
  }
  return providers;
}
