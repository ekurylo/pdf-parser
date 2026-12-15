import * as z from 'zod';

export const DOCUMENT_TYPES = ['faktura', 'umowa', 'oferta', 'raport', 'inne'] as const;

const text = z.string().trim().min(1);

const isoDate = z.iso.date();

const KNOWN_CURRENCIES: ReadonlySet<string> | null =
  typeof Intl.supportedValuesOf === 'function' ? new Set(Intl.supportedValuesOf('currency')) : null;

const currencyCode = z.string().regex(/^[A-Z]{3}$/, 'Oczekiwano kodu waluty ISO 4217');

// Lista kodów pochodzi z ICU i w przeglądarce może być inna niż w Workerze,
// dlatego sprawdzamy ją tylko w odpowiedzi modelu, nie w widoku ani w historii.
const knownCurrencyCode = currencyCode.refine(
  (code) => KNOWN_CURRENCIES === null || KNOWN_CURRENCIES.has(code),
  'Nieznany kod waluty ISO 4217',
);

const amountSchema = z.object({
  value: z.number(),
  currency: currencyCode,
  context: text,
});

const dateEntrySchema = z.object({
  date: isoDate,
  context: text,
});

// z.object usuwa pola spoza schematu; dodatkowe pola (meta) deklarujemy jawnie.
export const aiOutputSchema = z.object({
  document: z.object({
    language: z.string().regex(/^[a-z]{2}$/, 'Oczekiwano kodu języka ISO 639-1'),
    type: z.enum(DOCUMENT_TYPES),
    title: text.nullable(),
    date: isoDate.nullable(),
  }),
  summary: text,
  keyPoints: z.array(text).min(3).max(7),
  entities: z.object({
    organizations: z.array(text),
    people: z.array(text),
  }),
  amounts: z.array(amountSchema),
  dates: z.array(dateEntrySchema),
  keywords: z.array(text),
});

export const modelOutputSchema = aiOutputSchema.extend({
  amounts: z.array(amountSchema.extend({ currency: knownCurrencyCode })),
  promptInjectionSuspected: z.boolean().optional(),
});

export const metaSchema = z.object({
  analyzedAt: z.iso.datetime(),
  model: text,
  ocrPages: z.array(z.number().int().positive()),
  truncated: z.boolean(),
  warnings: z.array(text),
});

export const analysisResultSchema = aiOutputSchema.extend({
  document: aiOutputSchema.shape.document.extend({
    fileName: text,
    pages: z.number().int().positive(),
  }),
  meta: metaSchema.optional(),
});

export type AiOutput = z.infer<typeof aiOutputSchema>;
export type ModelOutput = z.infer<typeof modelOutputSchema>;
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

export function parseModelOutput(value: unknown): ParseOutcome<ModelOutput> {
  return toOutcome(modelOutputSchema.safeParse(value));
}

export function parseAnalysisResult(value: unknown): ParseOutcome<AnalysisResult> {
  return toOutcome(analysisResultSchema.safeParse(value));
}
