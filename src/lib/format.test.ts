import { describe, expect, it } from 'vitest';
import { formatAmount, formatBytes, formatPages } from './format';

describe('formatowanie', () => {
  it('formatuje kwoty po polsku, także czterocyfrowe', () => {
    expect(formatAmount(8600).replace(/\s/g, ' ')).toBe('8 600,00');
    expect(formatAmount(184500.5).replace(/\s/g, ' ')).toBe('184 500,50');
  });

  it('odmienia słowo „strona"', () => {
    expect([1, 2, 5, 12, 22].map(formatPages)).toEqual([
      '1 strona',
      '2 strony',
      '5 stron',
      '12 stron',
      '22 strony',
    ]);
  });

  it('formatuje rozmiar pliku', () => {
    expect(formatBytes(556 * 1024)).toBe('556 KB');
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2,5 MB');
  });
});
