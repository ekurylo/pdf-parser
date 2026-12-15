import * as z from 'zod';
import {
  MAX_CHUNKS,
  MAX_IMAGE_BASE64_CHARS,
  MAX_SCAN_PAGES,
  MAX_TEXT_CHARS,
} from '../../src/lib/limits';
import { aiOutputSchema } from '../../src/lib/schema';

const base = {
  fileName: z.string().trim().min(1).max(255),
  pages: z.number().int().positive().max(5000),
};

const pageImageSchema = z.strictObject({
  page: z.number().int().positive(),
  /** JPEG zakodowany w base64 (bez prefiksu data:). */
  data: z
    .string()
    .max(MAX_IMAGE_BASE64_CHARS)
    .regex(/^[A-Za-z0-9+/]+=*$/),
});

/**
 * Trzy tryby pracy endpointu /analyze:
 * - document: cały dokument w jednym żądaniu,
 * - chunk:    jeden fragment długiego dokumentu (F-08),
 * - merge:    połączenie wyników fragmentów w jeden wynik (F-08).
 */
export const analyzeRequestSchema = z.discriminatedUnion('mode', [
  z
    .strictObject({
      mode: z.literal('document'),
      ...base,
      text: z.string().max(MAX_TEXT_CHARS),
      images: z.array(pageImageSchema).max(MAX_SCAN_PAGES).default([]),
    })
    // Pusty dokument (bez tekstu i bez skanów) zmuszałby model do zgadywania.
    .refine((request) => request.text.trim() !== '' || request.images.length > 0, {
      error: 'Dokument nie zawiera tekstu ani obrazów stron',
      path: ['text'],
    }),
  z.strictObject({
    mode: z.literal('chunk'),
    ...base,
    text: z.string().min(1).max(MAX_TEXT_CHARS),
    images: z.array(pageImageSchema).max(MAX_SCAN_PAGES).default([]),
    part: z.number().int().positive(),
    parts: z.number().int().positive().max(MAX_CHUNKS),
  }),
  z.strictObject({
    mode: z.literal('merge'),
    ...base,
    // Tryb łączenia też ma limit tekstu: wyniki częściowe trafiają do modelu jako dane.
    partials: z
      .array(aiOutputSchema)
      .min(2)
      .max(MAX_CHUNKS)
      .refine((partials) => JSON.stringify(partials).length <= MAX_TEXT_CHARS, {
        error: `Wyniki częściowe przekraczają ${MAX_TEXT_CHARS} znaków`,
      }),
  }),
]);

export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;
