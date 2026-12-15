export const API_ERROR_CODES = [
  'FORBIDDEN_ORIGIN',
  'NOT_FOUND',
  'METHOD_NOT_ALLOWED',
  'PAYLOAD_TOO_LARGE',
  'INVALID_REQUEST',
  'RATE_LIMITED',
  'DAILY_LIMIT',
  'AI_UNAVAILABLE',
  'INVALID_AI_RESPONSE',
  'SERVER_MISCONFIGURED',
  'INTERNAL_ERROR',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export function isApiErrorCode(value: string): value is ApiErrorCode {
  return (API_ERROR_CODES as readonly string[]).includes(value);
}
