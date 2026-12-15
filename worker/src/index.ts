import { MAX_BODY_BYTES } from '../../src/lib/limits';
import { analyze } from './analyze';
import type { Env } from './env';
import { ApiError } from './errors';
import { createProviders } from './providers';
import { analyzeRequestSchema } from './request';

function allowedOrigins(env: Env): string[] {
  return env.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '');
}

/** Nagłówki CORS tylko dla originu z listy — nigdy „*". */
function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}

function errorResponse(error: ApiError, headers: Record<string, string>): Response {
  return json(
    { error: { code: error.code, message: error.message, details: error.details ?? null } },
    error.status,
    headers,
  );
}

/**
 * Czyta ciało żądania strumieniowo i przerywa po przekroczeniu limitu. Nie ufamy
 * nagłówkowi Content-Length: przy wysyłce „chunked" go nie ma, a można go też sfałszować.
 */
async function readJsonBody(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get('Content-Length') ?? '0');
  if (declared > MAX_BODY_BYTES) throw new ApiError('PAYLOAD_TOO_LARGE');
  if (request.body === null) throw new ApiError('INVALID_REQUEST', 'Brak ciała żądania');

  // Typy Workers opisują strumień jako ReadableStream<any>; ciało żądania to zawsze bajty.
  const reader = (request.body as ReadableStream<Uint8Array>).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new ApiError('PAYLOAD_TOO_LARGE');
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    throw new ApiError('INVALID_REQUEST', 'Ciało żądania nie jest poprawnym JSON-em');
  }
}

/**
 * Dwa limity: na adres IP i wspólny dla wszystkich. Nagłówek Origin chroni tylko przed
 * innymi stronami w przeglądarce — skrypt może go podrobić, więc kwotę AI chronią limity.
 */
async function enforceRateLimits(request: Request, env: Env): Promise<void> {
  if (env.RATE_LIMITER !== undefined) {
    const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    if (!(await env.RATE_LIMITER.limit({ key })).success) throw new ApiError('RATE_LIMITED');
  }
  if (env.GLOBAL_LIMITER !== undefined) {
    if (!(await env.GLOBAL_LIMITER.limit({ key: 'global' })).success) {
      throw new ApiError('RATE_LIMITED');
    }
  }
}

async function handle(request: Request, env: Env, origin: string): Promise<Response> {
  const headers = corsHeaders(origin);
  const url = new URL(request.url);

  if (url.pathname !== '/analyze') throw new ApiError('NOT_FOUND');
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') throw new ApiError('METHOD_NOT_ALLOWED');

  await enforceRateLimits(request, env);

  const parsed = analyzeRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new ApiError('INVALID_REQUEST', issue ? `${issue.path.join('.')}: ${issue.message}` : '');
  }

  const result = await analyze(parsed.data, {
    providers: createProviders(env),
    now: () => new Date(),
  });
  return json({ result }, 200, headers);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // Żądania bez nagłówka Origin lub z obcej domeny odrzucamy, zanim cokolwiek policzymy.
    const origin = request.headers.get('Origin');
    if (origin === null || !allowedOrigins(env).includes(origin)) {
      return errorResponse(new ApiError('FORBIDDEN_ORIGIN'), { Vary: 'Origin' });
    }

    try {
      return await handle(request, env, origin);
    } catch (error) {
      const apiError = error instanceof ApiError ? error : new ApiError('INTERNAL_ERROR');
      return errorResponse(apiError, corsHeaders(origin));
    }
  },
} satisfies ExportedHandler<Env>;
