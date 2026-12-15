export type ErrorCode =
  | 'FORBIDDEN_ORIGIN'
  | 'NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'PAYLOAD_TOO_LARGE'
  | 'INVALID_REQUEST'
  | 'RATE_LIMITED'
  | 'AI_UNAVAILABLE'
  | 'INVALID_AI_RESPONSE'
  | 'SERVER_MISCONFIGURED'
  | 'INTERNAL_ERROR';

const STATUS: Record<ErrorCode, number> = {
  FORBIDDEN_ORIGIN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  PAYLOAD_TOO_LARGE: 413,
  INVALID_REQUEST: 400,
  RATE_LIMITED: 429,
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
  AI_UNAVAILABLE: 'Usługa AI jest chwilowo niedostępna. Spróbuj ponownie za chwilę.',
  INVALID_AI_RESPONSE: 'Model AI zwrócił odpowiedź niezgodną ze schematem danych.',
  SERVER_MISCONFIGURED: 'Backend nie jest poprawnie skonfigurowany.',
  INTERNAL_ERROR: 'Wystąpił nieoczekiwany błąd serwera.',
};

/**
 * Błąd, który bezpiecznie pokazujemy użytkownikowi. `details` może zawierać tylko
 * nasze własne komunikaty (np. wynik walidacji Zod), nigdy tekstu od dostawcy AI.
 */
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
