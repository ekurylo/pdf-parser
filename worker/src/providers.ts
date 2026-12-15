import * as z from 'zod';
import type { Env } from './env';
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
  /** Zwraca surowy tekst odpowiedzi modelu (oczekujemy JSON). Rzuca błąd przy awarii transportu. */
  generate(input: ModelInput): Promise<string>;
}

const REQUEST_TIMEOUT_MS = 22_000;
const MAX_OUTPUT_TOKENS = 4096;
/** Zapasowy model ma mały darmowy budżet, więc dostaje krótszy tekst. */
const FALLBACK_MAX_PROMPT_CHARS = 45_000;

const geminiResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({ parts: z.array(z.object({ text: z.string().optional() })) }).optional(),
      }),
    )
    .min(1),
});

function createGeminiProvider(apiKey: string, model: string): Provider {
  return {
    model,
    supportsImages: true,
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
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        },
      );
      if (!response.ok) {
        throw new Error(`Gemini HTTP ${response.status}`);
      }

      const parsed = geminiResponseSchema.safeParse(await response.json());
      if (!parsed.success) throw new Error('Gemini: nieoczekiwany kształt odpowiedzi');
      const text = (parsed.data.candidates[0]?.content?.parts ?? [])
        .map((part) => part.text ?? '')
        .join('');
      if (text === '') throw new Error('Gemini: pusta odpowiedź');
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
    async generate({ prompt }) {
      const raw = await ai.run(model, {
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt.slice(0, FALLBACK_MAX_PROMPT_CHARS) },
        ],
        max_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0.1,
        response_format: { type: 'json_schema', json_schema: LLM_JSON_SCHEMA },
      });
      const parsed = workersAiResponseSchema.safeParse(raw);
      if (!parsed.success) throw new Error('Workers AI: nieoczekiwany kształt odpowiedzi');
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
