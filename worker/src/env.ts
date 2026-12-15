export interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  GEMINI_API_KEY?: string;
  ALLOWED_ORIGINS: string;
  GEMINI_MODEL: string;
  FALLBACK_MODEL: string;
  AI?: AiBinding;
  RATE_LIMITER?: RateLimiter;
  GLOBAL_LIMITER?: RateLimiter;
}
