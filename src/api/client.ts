import * as z from 'zod';
import { type ApiErrorCode, isApiErrorCode } from '../lib/apiErrors';
import { AppError, type AppErrorCode } from '../lib/errors';
import { CLIENT_TIMEOUT_MS } from '../lib/limits';
import { type AnalysisResult, parseAnalysisResult } from '../lib/schema';

const errorBodySchema = z.object({
  error: z.object({ code: z.string(), details: z.string().nullable().optional() }),
});

const SERVER_CODES: Record<ApiErrorCode, AppErrorCode> = {
  FORBIDDEN_ORIGIN: 'CONFIG',
  NOT_FOUND: 'CONFIG',
  METHOD_NOT_ALLOWED: 'CONFIG',
  RATE_LIMITED: 'RATE_LIMITED',
  DAILY_LIMIT: 'DAILY_LIMIT',
  AI_UNAVAILABLE: 'AI_UNAVAILABLE',
  INVALID_AI_RESPONSE: 'INVALID_AI_RESPONSE',
  INVALID_REQUEST: 'INVALID_REQUEST',
  PAYLOAD_TOO_LARGE: 'INVALID_REQUEST',
  SERVER_MISCONFIGURED: 'AI_UNAVAILABLE',
  INTERNAL_ERROR: 'UNKNOWN',
};

function apiUrl(): string {
  const base: unknown = import.meta.env.VITE_API_URL;
  if (typeof base !== 'string' || base === '') throw new AppError('CONFIG');
  return `${base.replace(/\/+$/, '')}/analyze`;
}

async function readError(response: Response): Promise<AppError> {
  try {
    const parsed = errorBodySchema.safeParse(await response.json());
    if (parsed.success) {
      const serverCode = parsed.data.error.code;
      const code = isApiErrorCode(serverCode) ? SERVER_CODES[serverCode] : 'UNKNOWN';
      return new AppError(code, parsed.data.error.details ?? undefined);
    }
  } catch {
    // Ciało nie jest JSON-em — niżej zwracamy błąd ogólny.
  }
  if (response.status === 429) return new AppError('RATE_LIMITED');
  return new AppError(response.status >= 500 ? 'AI_UNAVAILABLE' : 'UNKNOWN');
}

export async function postAnalyze(body: unknown, signal: AbortSignal): Promise<AnalysisResult> {
  const url = apiUrl();
  const timeout = AbortSignal.timeout(CLIENT_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, timeout]),
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new AppError(timeout.aborted ? 'TIMEOUT' : 'NETWORK');
  }

  if (!response.ok) throw await readError(response);

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AppError('INVALID_AI_RESPONSE', 'Odpowiedź serwera nie jest poprawnym JSON-em');
  }
  const result: unknown =
    typeof payload === 'object' && payload !== null && 'result' in payload
      ? payload.result
      : undefined;
  const outcome = parseAnalysisResult(result);
  if (!outcome.ok) throw new AppError('INVALID_AI_RESPONSE', outcome.error);
  return outcome.data;
}
