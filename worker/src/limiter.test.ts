// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  DAILY_REQUEST_LIMIT,
  RATE_LIMIT_GLOBAL,
  RATE_LIMIT_PER_IP,
  RATE_LIMIT_WINDOW_MS,
} from '../../src/lib/limits';
import { type LimitStorage, RateLimiterObject, RequestLimiter } from './limiter';

function memoryStorage(): LimitStorage & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    get: <T>(key: string) => Promise.resolve(data.get(key) as T | undefined),
    put: (key: string, value: unknown) => {
      data.set(key, value);
      return Promise.resolve();
    },
  };
}

const NOON = Date.parse('2026-12-15T12:00:00Z');

async function run(limiter: RequestLimiter, ip: string, times: number, now = NOON) {
  const verdicts: string[] = [];
  for (let index = 0; index < times; index += 1) verdicts.push(await limiter.check(ip, now));
  return verdicts;
}

describe('RequestLimiter', () => {
  it('przepuszcza RATE_LIMIT_PER_IP żądań z jednego IP na minutę, kolejne odrzuca', async () => {
    const verdicts = await run(
      new RequestLimiter(memoryStorage()),
      '1.1.1.1',
      RATE_LIMIT_PER_IP + 1,
    );
    expect(verdicts.slice(0, RATE_LIMIT_PER_IP).every((verdict) => verdict === 'ok')).toBe(true);
    expect(verdicts.at(-1)).toBe('minute');
  });

  it('liczy też limit wspólny dla wszystkich adresów', async () => {
    const limiter = new RequestLimiter(memoryStorage());
    for (let index = 0; index < RATE_LIMIT_GLOBAL; index += 1) {
      expect(await limiter.check(`10.0.0.${index}`, NOON)).toBe('ok');
    }
    expect(await limiter.check('10.0.1.1', NOON)).toBe('minute');
  });

  it('zwalnia miejsce po upływie okna', async () => {
    const limiter = new RequestLimiter(memoryStorage());
    await run(limiter, '1.1.1.1', RATE_LIMIT_PER_IP);
    expect(await limiter.check('1.1.1.1', NOON + 1000)).toBe('minute');
    expect(await limiter.check('1.1.1.1', NOON + RATE_LIMIT_WINDOW_MS + 1)).toBe('ok');
  });

  it('zatrzymuje się na dziennej puli i liczy ją osobno dla każdego dnia', async () => {
    const storage = memoryStorage();
    storage.data.set('day:2026-12-15', DAILY_REQUEST_LIMIT);
    const limiter = new RequestLimiter(storage);
    expect(await limiter.check('1.1.1.1', NOON)).toBe('day');
    expect(await limiter.check('1.1.1.1', NOON + 24 * 60 * 60 * 1000)).toBe('ok');
    expect(storage.data.get('day:2026-12-16')).toBe(1);
  });

  it('odrzucone żądania nie zużywają dziennej puli', async () => {
    const storage = memoryStorage();
    await run(new RequestLimiter(storage), '1.1.1.1', RATE_LIMIT_PER_IP + 5);
    expect(storage.data.get('day:2026-12-15')).toBe(RATE_LIMIT_PER_IP);
  });
});

describe('RateLimiterObject', () => {
  it('odpowiada werdyktem dla adresu z zapytania', async () => {
    const object = new RateLimiterObject({ storage: memoryStorage() });
    const response = await object.fetch(new Request('https://limiter/check?ip=1.1.1.1'));
    expect(await response.json()).toEqual({ verdict: 'ok' });
  });
});
