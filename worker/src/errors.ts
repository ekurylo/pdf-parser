import type { ApiErrorCode } from '../../src/lib/apiErrors';

export type ErrorCode = ApiErrorCode;

const STATUS: Record<ErrorCode, number> = {
  FORBIDDEN_ORIGIN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  PAYLOAD_TOO_LARGE: 413,
  INVALID_REQUEST: 400,
  RATE_LIMITED: 429,
  DAILY_LIMIT: 429,
  AI_UNAVAILABLE: 503,
  INVALID_AI_RESPONSE: 502,
  SERVER_MISCONFIGURED: 500,
  INTERNAL_ERROR: 500,
};

const MESSAGE: Record<ErrorCode, string> = {
  FORBIDDEN_ORIGIN: 'To API przyjmuje żądania wyłącznie z aplikacji PDF Insight.',
  NOT_FOUND: 'Nie znaleziono takiego adresu.',
  METHOD_NOT_ALLOWED: 'Niedozwolona metoda HTTP.',
  PAYLOAD_TOO_LARGE: 'Przesłane dane są zbyt duże.',
  INVALID_REQUEST: 'Nieprawidłowe dane żądania.',
  RATE_LIMITED: 'Zbyt wiele żądań. Odczekaj minutę i spróbuj ponownie.',
  DAILY_LIMIT: 'Dzienny limit analiz w demo został wyczerpany. Spróbuj ponownie jutro.',
  AI_UNAVAILABLE: 'Usługa AI jest chwilowo niedostępna. Spróbuj ponownie za chwilę.',
  INVALID_AI_RESPONSE: 'Model AI zwrócił odpowiedź niezgodną ze schematem danych.',
  SERVER_MISCONFIGURED: 'Backend nie jest poprawnie skonfigurowany.',
  INTERNAL_ERROR: 'Wystąpił nieoczekiwany błąd serwera.',
};

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details: string | undefined;

  constructor(code: ErrorCode, details?: string) {
    super(MESSAGE[code]);
    this.code = code;
    this.status = STATUS[code];
    this.details = details;
  }
}
