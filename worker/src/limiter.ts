import {
  DAILY_REQUEST_LIMIT,
  RATE_LIMIT_GLOBAL,
  RATE_LIMIT_PER_IP,
  RATE_LIMIT_WINDOW_MS,
} from '../../src/lib/limits';

export type LimitVerdict = 'ok' | 'minute' | 'day';

export interface LimitStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
}

export class SlidingWindows {
  private readonly global: number[] = [];
  private readonly perIp = new Map<string, number[]>();

  private static prune(times: number[], now: number): void {
    while (times.length > 0 && (times[0] ?? 0) <= now - RATE_LIMIT_WINDOW_MS) times.shift();
  }

  allows(ip: string, now: number): boolean {
    SlidingWindows.prune(this.global, now);
    const ipTimes = this.perIp.get(ip) ?? [];
    SlidingWindows.prune(ipTimes, now);
    if (ipTimes.length === 0) this.perIp.delete(ip);
    return this.global.length < RATE_LIMIT_GLOBAL && ipTimes.length < RATE_LIMIT_PER_IP;
  }

  record(ip: string, now: number): void {
    this.global.push(now);
    const ipTimes = this.perIp.get(ip) ?? [];
    ipTimes.push(now);
    this.perIp.set(ip, ipTimes);
  }
}

// Jeden obiekt dla całego Workera: wbudowany Rate Limiting binding liczy lokalnie
// na każdej maszynie i na produkcji nie zablokował 25 żądań z rzędu.
export class RequestLimiter {
  private readonly windows = new SlidingWindows();

  constructor(private readonly storage: LimitStorage) {}

  async check(ip: string, now: number): Promise<LimitVerdict> {
    const dayKey = `day:${new Date(now).toISOString().slice(0, 10)}`;
    const usedToday = (await this.storage.get<number>(dayKey)) ?? 0;
    if (usedToday >= DAILY_REQUEST_LIMIT) return 'day';
    if (!this.windows.allows(ip, now)) return 'minute';
    this.windows.record(ip, now);
    await this.storage.put(dayKey, usedToday + 1);
    return 'ok';
  }
}

export class RateLimiterObject {
  private readonly limiter: RequestLimiter;

  constructor(state: { storage: LimitStorage }) {
    this.limiter = new RequestLimiter(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    const ip = new URL(request.url).searchParams.get('ip') ?? 'unknown';
    return Response.json({ verdict: await this.limiter.check(ip, Date.now()) });
  }
}
