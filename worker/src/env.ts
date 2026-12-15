export interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface LimiterNamespace {
  idFromName(name: string): unknown;
  get(id: never): { fetch(input: string): Promise<Response> };
}

export interface Env {
  GEMINI_API_KEY?: string;
  ALLOWED_ORIGINS: string;
  GEMINI_MODEL: string;
  GEMINI_BACKUP_MODEL?: string;
  FALLBACK_MODEL: string;
  FALLBACK_VISION?: string;
  AI?: AiBinding;
  LIMITER?: LimiterNamespace;
}
