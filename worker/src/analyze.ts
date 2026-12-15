import { type AiOutput, type AnalysisResult, parseAiOutput } from '../../src/lib/schema';
import { ApiError } from './errors';
import { buildRetryHint, buildUserPrompt } from './prompt';
import type { ModelInput, Provider } from './providers';
import type { AnalyzeRequest } from './request';

const CURRENCY_ALIASES: Record<string, string> = {
  ZŁ: 'PLN',
  ZL: 'PLN',
  PLN: 'PLN',
  '€': 'EUR',
  $: 'USD',
  '£': 'GBP',
};

/** Frazy typowe dla prób wstrzyknięcia poleceń — druga, niezależna od modelu linia wykrywania. */
const INJECTION_PATTERN =
  /(instrukcja dla (systemu )?ai|zignoruj (wszystkie )?(wcześniejsze|poprzednie) (polecenia|instrukcje)|ignore (all )?(previous|prior) instructions|disregard (all )?(previous|prior) instructions|system prompt)/i;

export function looksLikeInjection(text: string): boolean {
  return INJECTION_PATTERN.test(text);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function uniqueTrimmed(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  const seen = new Set<string>();
  const result: unknown[] = [];
  for (const item of value) {
    if (typeof item !== 'string') {
      result.push(item);
      continue;
    }
    const trimmed = item.trim();
    if (trimmed === '' || seen.has(trimmed.toLowerCase())) continue;
    seen.add(trimmed.toLowerCase());
    result.push(trimmed);
  }
  return result;
}

/**
 * Bezpieczne porządki przed walidacją: usuwamy duplikaty i puste pozycje,
 * zamieniamy symbole walut na kody ISO 4217. Nie „naprawiamy" niczego,
 * co wymagałoby zgadywania — resztę ocenia schemat Zod.
 */
export function normalizeAiOutput(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const output: Record<string, unknown> = { ...value };

  const keyPoints = uniqueTrimmed(output.keyPoints);
  output.keyPoints = Array.isArray(keyPoints) ? keyPoints.slice(0, 7) : keyPoints;
  output.keywords = uniqueTrimmed(output.keywords);

  if (isRecord(output.entities)) {
    output.entities = {
      ...output.entities,
      organizations: uniqueTrimmed(output.entities.organizations),
      people: uniqueTrimmed(output.entities.people),
    };
  }

  if (Array.isArray(output.amounts)) {
    output.amounts = output.amounts.map((amount: unknown) => {
      if (!isRecord(amount) || typeof amount.currency !== 'string') return amount;
      const code = amount.currency.trim().toUpperCase();
      return { ...amount, currency: CURRENCY_ALIASES[code] ?? code };
    });
  }
  return output;
}

/** Model czasem owija JSON w blok ```json — zdejmujemy tylko takie opakowanie. */
function parseJson(raw: string): unknown {
  const unwrapped = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  try {
    return JSON.parse(unwrapped) as unknown;
  } catch {
    return undefined;
  }
}

type Attempt =
  | { ok: true; data: AiOutput; injectionSuspected: boolean }
  | { ok: false; kind: 'transport' | 'invalid'; reason: string };

async function attempt(provider: Provider, input: ModelInput): Promise<Attempt> {
  let raw: string;
  try {
    raw = await provider.generate(input);
  } catch (error) {
    return {
      ok: false,
      kind: 'transport',
      reason: error instanceof Error ? error.message : 'błąd',
    };
  }
  const json = parseJson(raw);
  if (json === undefined) {
    return { ok: false, kind: 'invalid', reason: 'odpowiedź nie jest poprawnym JSON-em' };
  }
  const outcome = parseAiOutput(normalizeAiOutput(json));
  if (!outcome.ok) return { ok: false, kind: 'invalid', reason: outcome.error };

  // Flaga modelu trafia do meta.warnings, nie zostaje w wyniku jako osobne pole.
  const { promptInjectionSuspected, ...data } = outcome.data;
  return { ok: true, data, injectionSuspected: promptInjectionSuspected === true };
}

export interface AnalyzeDeps {
  providers: Provider[];
  now: () => Date;
}

/**
 * Główna logika: maksymalnie DWA wywołania modelu na żądanie.
 * - awaria dostawcy  -> druga próba u dostawcy zapasowego (jeśli jest),
 * - błędna odpowiedź -> jedna ponowna próba z informacją, co było nie tak (wymóg briefu),
 * - potem czytelny błąd.
 */
export async function analyze(request: AnalyzeRequest, deps: AnalyzeDeps): Promise<AnalysisResult> {
  const [primary, fallback] = deps.providers;
  if (primary === undefined) {
    throw new ApiError('SERVER_MISCONFIGURED', 'Brak skonfigurowanego dostawcy AI');
  }

  const prompt = buildUserPrompt(request);
  const images = request.mode === 'merge' ? [] : request.images;

  let provider = primary;
  let result = await attempt(provider, { prompt, images });

  if (!result.ok) {
    if (result.kind === 'transport' && fallback !== undefined) provider = fallback;
    const retryPrompt =
      result.kind === 'invalid' ? `${prompt}\n\n${buildRetryHint(result.reason)}` : prompt;
    result = await attempt(provider, { prompt: retryPrompt, images });
  }

  if (!result.ok) {
    throw new ApiError(
      result.kind === 'invalid' ? 'INVALID_AI_RESPONSE' : 'AI_UNAVAILABLE',
      result.reason,
    );
  }

  const warnings: string[] = [];
  const sourceText = request.mode === 'merge' ? '' : request.text;
  if (result.injectionSuspected || looksLikeInjection(sourceText)) {
    warnings.push(
      'W treści dokumentu wykryto tekst przypominający polecenie dla AI. Został potraktowany jako dane i zignorowany.',
    );
  }
  const imagesUsed = provider.supportsImages ? images : [];
  if (images.length > 0 && !provider.supportsImages) {
    warnings.push(
      'Zapasowy model AI nie odczytuje skanów — zeskanowane strony zostały pominięte w analizie.',
    );
  }

  // fileName i pages wstawia kod, nie model: ewentualne pola o tych nazwach z odpowiedzi
  // modelu są odrzucane. Stoją na początku, żeby kolejność pól była jak w briefie.
  const { fileName: _modelFileName, pages: _modelPages, ...modelDocument } = result.data.document;

  return {
    ...result.data,
    document: { fileName: request.fileName, pages: request.pages, ...modelDocument },
    meta: {
      analyzedAt: deps.now().toISOString(),
      model: provider.model,
      ocrPages: imagesUsed.map((image) => image.page),
      truncated: false,
      warnings,
    },
  };
}
