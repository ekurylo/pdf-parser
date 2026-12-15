import { MAX_BODY_BYTES } from '../../src/lib/limits';
import { analyze } from './analyze';
import type { Env } from './env';
import { ApiError } from './errors';
import { createProviders } from './providers';

export { RateLimiterObject } from './limiter';
import { analyzeRequestSchema } from './request';

function allowedOrigins(env: Env): string[] {
  return env.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '');
}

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

// Czytamy strumieniowo z twardym limitem: Content-Length można pominąć albo sfałszować.
async function readJsonBody(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get('Content-Length') ?? '0');
  if (declared > MAX_BODY_BYTES) throw new ApiError('PAYLOAD_TOO_LARGE');
  if (request.body === null) throw new ApiError('INVALID_REQUEST', 'Brak ciała żądania');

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

// Origin można podrobić poza przeglądarką, więc darmową kwotę AI chronią limity, nie CORS.
async function enforceRateLimits(request: Request, env: Env): Promise<void> {
  if (env.LIMITER === undefined) return;
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  let verdict: unknown;
  try {
    const stub = env.LIMITER.get(env.LIMITER.idFromName('global') as never);
    const response = await stub.fetch(`https://limiter/check?ip=${encodeURIComponent(ip)}`);
    verdict = (await response.json<{ verdict?: unknown }>()).verdict;
  } catch {
    // Awaria licznika nie wyłącza demo; wtedy chronią limity rozmiaru i dostawcy.
    return;
  }
  if (verdict === 'minute') throw new ApiError('RATE_LIMITED');
  if (verdict === 'day') throw new ApiError('DAILY_LIMIT');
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
