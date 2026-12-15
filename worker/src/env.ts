/** Minimalny opis bindingu Workers AI — używamy tylko metody `run`. */
export interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  /** Sekret (wrangler secret put). Nigdy nie trafia do repozytorium ani do frontendu. */
  GEMINI_API_KEY?: string;
  ALLOWED_ORIGINS: string;
  GEMINI_MODEL: string;
  FALLBACK_MODEL: string;
  AI?: AiBinding;
  /** Limit na adres IP. */
  RATE_LIMITER?: RateLimiter;
  /** Wspólny limit dla wszystkich klientów — chroni darmową kwotę dostawcy AI. */
  GLOBAL_LIMITER?: RateLimiter;
}
