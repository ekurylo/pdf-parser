// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { ANALYZE_BUDGET_MS, PRIMARY_TIMEOUT_MS } from '../../src/lib/limits';
import { analyze } from './analyze';
import { ApiError } from './errors';
import { type Provider, ProviderError } from './providers';

vi.mock('../../src/lib/limits', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/lib/limits')>()),
  PRIMARY_RETRY_DELAYS_MS: [0, 0, 0],
}));

function provider(model: string, generate: Provider['generate']): Provider {
  return {
    model,
    supportsImages: true,
    maxTextChars: null,
    timeoutMs: PRIMARY_TIMEOUT_MS,
    generate,
  };
}

const request = {
  mode: 'document' as const,
  fileName: 'a.pdf',
  pages: 1,
  text: 'Treść umowy.',
  images: [],
};

describe('analyze — budżet czasu', () => {
  it('nie zaczyna próby, która nie zdąży przed końcem budżetu', async () => {
    let clock = 0;
    const overloaded = vi.fn(() => {
      // Każda nieudana próba „trwa" tyle, że po drugiej nie ma już czasu na kolejną.
      clock += ANALYZE_BUDGET_MS / 2 - PRIMARY_TIMEOUT_MS / 2;
      return Promise.reject(new ProviderError('busy', 'http_503'));
    });
    const backup = vi.fn(() => Promise.resolve('{}'));

    const outcome = analyze(request, {
      providers: [provider('primary', overloaded), provider('backup', backup)],
      now: () => new Date(clock),
    });

    await expect(outcome).rejects.toBeInstanceOf(ApiError);
    expect(overloaded.mock.calls.length).toBeLessThan(4);
    expect(backup).not.toHaveBeenCalled();
  });
});
