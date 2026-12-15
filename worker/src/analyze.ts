import { type AiOutput, type AnalysisResult, parseModelOutput } from '../../src/lib/schema';
import { ANALYZE_BUDGET_MS, PRIMARY_RETRY_DELAYS_MS } from '../../src/lib/limits';
import { ApiError } from './errors';
import { buildRetryHint, buildUserPrompt } from './prompt';
import { type ModelInput, type Provider, ProviderError } from './providers';
import type { AnalyzeRequest } from './request';

const CURRENCY_ALIASES: Record<string, string> = {
  ZŁ: 'PLN',
  ZL: 'PLN',
  PLN: 'PLN',
  '€': 'EUR',
  $: 'USD',
  '£': 'GBP',
};

const INJECTION_PATTERN =
  /(instrukcja dla (systemu )?ai|zignoruj (wszystkie )?(wcześniejsze|poprzednie) (polecenia|instrukcje)|ignore (all )?(previous|prior) instructions|disregard (all )?(previous|prior) instructions)/i;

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

export function normalizeAiOutput(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const output: Record<string, unknown> = { ...value };

  if (isRecord(output.document) && typeof output.document.language === 'string') {
    output.document = {
      ...output.document,
      language: output.document.language.trim().toLowerCase(),
    };
  }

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
  | { ok: false; kind: 'invalid'; reason: string }
  | { ok: false; kind: 'transport'; code: string };

// Ponawiamy tylko chwilowe awarie: 5xx (np. 503 przy przeciążeniu), sieć i uszkodzoną odpowiedź.
function isTransient(code: string): boolean {
  return (
    code === 'network' ||
    code.startsWith('http_5') ||
    ['empty', 'bad_shape', 'cut_off'].includes(code)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function transportCode(error: unknown): string {
  if (error instanceof ProviderError) return error.code;
  if (error instanceof Error && error.name === 'TimeoutError') return 'timeout';
  return 'network';
}

async function attempt(provider: Provider, input: ModelInput): Promise<Attempt> {
  let raw: string;
  try {
    raw = await provider.generate(input);
  } catch (error) {
    return {
      ok: false,
      kind: 'transport',
      // Treść błędu dostawcy celowo nie idzie dalej — tylko nasz kod przyczyny.
      code: transportCode(error),
    };
  }
  const json = parseJson(raw);
  if (json === undefined) {
    return { ok: false, kind: 'invalid', reason: 'odpowiedź nie jest poprawnym JSON-em' };
  }
  const outcome = parseModelOutput(normalizeAiOutput(json));
  if (!outcome.ok) return { ok: false, kind: 'invalid', reason: outcome.error };

  const { promptInjectionSuspected, ...data } = outcome.data;
  return { ok: true, data, injectionSuspected: promptInjectionSuspected === true };
}

const ABBREVIATIONS =
  /(?:^|[\s(])(sp|nr|ul|tj|np|ok|pkt|ust|art|poz|godz|dr|inż|prof|al|tel|wg|zob|m\.in|im|dz|tzw|ww|jw)\.$/i;

const INITIAL = /(?:^|[\s(])\p{Lu}\.$/u;

function sentencesLabel(count: number): string {
  const lastTwo = count % 100;
  const last = count % 10;
  if (count === 1) return '1 zdanie';
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} zdania`;
  return `${count} zdań`;
}

export function countSentences(text: string): number {
  const parts = text.trim().split(/(?<=[.!?…])\s+(?=[\p{Lu}\d„"])/u);
  let count = 0;
  let pending = '';
  for (const part of parts) {
    pending = pending === '' ? part : `${pending} ${part}`;
    if (ABBREVIATIONS.test(pending) || INITIAL.test(pending)) continue;
    count += 1;
    pending = '';
  }
  return pending === '' ? count : count + 1;
}

export interface AnalyzeDeps {
  providers: Provider[];
  now: () => Date;
}

// Błędna odpowiedź -> 1 ponowienie z podpowiedzią (brief). Przejściowa awaria Gemini (503, sieć)
// -> do 2 krótkich ponowień; 429 lub limit czasu -> od razu model zapasowy.
export async function analyze(request: AnalyzeRequest, deps: AnalyzeDeps): Promise<AnalysisResult> {
  const [primary, ...backups] = deps.providers;
  if (primary === undefined) {
    throw new ApiError('SERVER_MISCONFIGURED', 'Brak skonfigurowanego dostawcy AI');
  }

  const images = request.mode === 'merge' ? [] : request.images;
  const hasText = request.mode === 'merge' || request.text.trim() !== '';
  const mergeChars = request.mode === 'merge' ? JSON.stringify(request.partials).length : 0;
  const canHandle = (candidate: Provider): boolean =>
    (hasText || candidate.supportsImages) &&
    (candidate.maxTextChars === null || mergeChars <= candidate.maxTextChars);

  const callFor = (candidate: Provider, hint?: string) => {
    const { prompt, truncated } = buildUserPrompt(request, candidate.maxTextChars);
    const input: ModelInput = {
      prompt: hint === undefined ? prompt : `${prompt}\n\n${hint}`,
      images: candidate.supportsImages ? images : [],
    };
    return { input, truncated };
  };

  if (!canHandle(primary)) throw new ApiError('AI_UNAVAILABLE');
  const failures: string[] = [];
  const fail = (candidate: Provider, code: string) => failures.push(`${candidate.model}:${code}`);
  const startedAt = deps.now().getTime();
  // Kolejna próba tylko wtedy, gdy zdąży przed końcem budżetu (inaczej przeglądarka i tak zrezygnuje).
  const fits = (candidate: Provider, pause = 0) =>
    deps.now().getTime() - startedAt + pause + candidate.timeoutMs <= ANALYZE_BUDGET_MS;

  let provider = primary;
  let call = callFor(provider);
  let result = await attempt(provider, call.input);

  for (const delay of PRIMARY_RETRY_DELAYS_MS) {
    if (result.ok || result.kind !== 'transport' || !isTransient(result.code)) break;
    if (!fits(provider, delay)) break;
    fail(provider, result.code);
    await sleep(delay);
    result = await attempt(provider, call.input);
  }

  if (!result.ok && result.kind === 'invalid') {
    call = callFor(provider, buildRetryHint(result.reason));
    result = await attempt(provider, call.input);
  }

  // Awaria transportu: kolejni dostawcy z listy, po jednej próbie każdy.
  for (const backup of backups) {
    if (result.ok || result.kind !== 'transport') break;
    if (!canHandle(backup) || !fits(backup)) continue;
    fail(provider, result.code);
    provider = backup;
    call = callFor(provider);
    result = await attempt(provider, call.input);
  }

  if (!result.ok) {
    if (result.kind === 'invalid') throw new ApiError('INVALID_AI_RESPONSE', result.reason);
    fail(provider, result.code);
    throw new ApiError('AI_UNAVAILABLE', failures.join(' · '));
  }

  const warnings: string[] = [];
  const sourceText = request.mode === 'merge' ? '' : request.text;
  if (result.injectionSuspected || looksLikeInjection(sourceText)) {
    warnings.push(
      'W treści dokumentu wykryto tekst przypominający polecenie dla AI. Został potraktowany jako dane i zignorowany.',
    );
  }
  if (images.length > 0 && !provider.supportsImages) {
    warnings.push(
      'Zapasowy model AI nie odczytuje skanów — zeskanowane strony zostały pominięte w analizie.',
    );
  }
  if (call.truncated) {
    warnings.push(
      request.mode === 'chunk'
        ? `Zapasowy model AI przyjmuje krótszy tekst — z fragmentu ${request.part} przeanalizowano tylko początek.`
        : 'Zapasowy model AI przyjmuje krótszy tekst — przeanalizowano tylko początek dokumentu.',
    );
  }
  const sentences = countSentences(result.data.summary);
  if (request.mode !== 'chunk' && (sentences < 3 || sentences > 5)) {
    warnings.push(`Podsumowanie ma ok. ${sentencesLabel(sentences)} zamiast oczekiwanych 3–5.`);
  }

  return {
    ...result.data,
    // fileName i pages wstawia kod — model ich nie zna i nie może ich podać.
    document: { fileName: request.fileName, pages: request.pages, ...result.data.document },
    meta: {
      analyzedAt: deps.now().toISOString(),
      model: provider.model,
      ocrPages: call.input.images.map((image) => image.page),
      truncated: call.truncated,
      warnings,
    },
  };
}
