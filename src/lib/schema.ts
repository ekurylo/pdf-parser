import * as z from 'zod';

/**
 * Schemat wyniku analizy — sekcja 04 briefu.
 * Ten sam plik importuje frontend (walidacja przed wyświetleniem) i Worker
 * (walidacja odpowiedzi modelu), więc kontrakt nie może się rozjechać.
 */

export const DOCUMENT_TYPES = ['faktura', 'umowa', 'oferta', 'raport', 'inne'] as const;

const text = z.string().trim().min(1);

/** Data kalendarzowa ISO 8601 (RRRR-MM-DD); Zod odrzuca też np. 2026-13-01. */
const isoDate = z.iso.date();

/** Kod waluty ISO 4217: trzy wielkie litery. */
const currencyCode = z.string().regex(/^[A-Z]{3}$/, 'Oczekiwano kodu waluty ISO 4217');

const amountSchema = z.looseObject({
  value: z.number(),
  currency: currencyCode,
  context: text,
});

const dateEntrySchema = z.looseObject({
  date: isoDate,
  context: text,
});

/**
 * Część wyniku, którą wypełnia model AI. Nazwy pliku i liczby stron model nie zna
 * i nie może ich zgadywać — dopisuje je kod (patrz `buildResult`).
 */
export const aiOutputSchema = z.looseObject({
  document: z.looseObject({
    language: z.string().regex(/^[a-z]{2}$/, 'Oczekiwano kodu języka ISO 639-1'),
    type: z.enum(DOCUMENT_TYPES),
    title: text.nullable(),
    date: isoDate.nullable(),
  }),
  summary: text,
  keyPoints: z.array(text).min(3).max(7),
  entities: z.looseObject({
    organizations: z.array(text),
    people: z.array(text),
  }),
  amounts: z.array(amountSchema),
  dates: z.array(dateEntrySchema),
  keywords: z.array(text),
});

/** Dodatkowe pole (brief pozwala dodawać pola): informacje o przebiegu analizy. */
export const metaSchema = z.looseObject({
  analyzedAt: z.iso.datetime(),
  model: text,
  ocrPages: z.array(z.number().int().positive()),
  truncated: z.boolean(),
  warnings: z.array(text),
});

/** Pełny wynik analizy — dokładnie to trafia do widoku i do pliku .json. */
export const analysisResultSchema = aiOutputSchema.extend({
  document: aiOutputSchema.shape.document.extend({
    fileName: text,
    pages: z.number().int().positive(),
  }),
  meta: metaSchema.optional(),
});

export type AiOutput = z.infer<typeof aiOutputSchema>;
export type AnalysisMeta = z.infer<typeof metaSchema>;
export type AnalysisResult = z.infer<typeof analysisResultSchema>;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export type ParseOutcome<T> = { ok: true; data: T } | { ok: false; error: string };

function toOutcome<T>(result: z.ZodSafeParseResult<T>): ParseOutcome<T> {
  if (result.success) return { ok: true, data: result.data };
  const issues = result.error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`);
  return { ok: false, error: issues.join('; ') };
}

export function parseAiOutput(value: unknown): ParseOutcome<AiOutput> {
  return toOutcome(aiOutputSchema.safeParse(value));
}

export function parseAnalysisResult(value: unknown): ParseOutcome<AnalysisResult> {
  return toOutcome(analysisResultSchema.safeParse(value));
}
