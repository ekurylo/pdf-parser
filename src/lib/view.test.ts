import { describe, expect, it } from 'vitest';
import { tokenizeJsonLine } from './jsonTokens';
import { noOrphans } from './typography';

describe('tokenizeJsonLine', () => {
  const sample = JSON.stringify(
    {
      title: 'Umowa nr 14/2026: "CRM" \\ test',
      pages: 12,
      ratio: -0.5,
      date: null,
      ok: true,
      list: [1, 'a'],
    },
    null,
    2,
  ).split('\n');

  it('składa się z powrotem w wiersz wejściowy', () => {
    for (const line of sample) {
      expect(
        tokenizeJsonLine(line)
          .map((token) => token.text)
          .join(''),
      ).toBe(line);
    }
  });

  it('odróżnia klucz od wartości tekstowej', () => {
    const tokens = tokenizeJsonLine('  "type": "umowa",');
    expect(tokens.find((token) => token.kind === 'key')?.text).toBe('"type"');
    expect(tokens.find((token) => token.kind === 'string')?.text).toBe('"umowa"');
  });

  it('nie traktuje cyfr wewnątrz tekstu jako liczb', () => {
    const tokens = tokenizeJsonLine('  "title": "Umowa nr 14/2026",');
    expect(tokens.some((token) => token.kind === 'number')).toBe(false);
  });

  it('rozpoznaje liczby i literały', () => {
    expect(tokenizeJsonLine('  "pages": 12,').some((t) => t.kind === 'number')).toBe(true);
    expect(tokenizeJsonLine('  "date": null').some((t) => t.kind === 'literal')).toBe(true);
  });
});

describe('noOrphans', () => {
  it('przykleja jednoliterowe słowa do następnego wyrazu', () => {
    expect(noOrphans('Umowa o wdrożenie i utrzymanie w modelu SaaS')).toBe(
      'Umowa o wdrożenie i utrzymanie w modelu SaaS',
    );
  });

  it('nie zmienia dłuższych słów ani liter w środku wyrazu', () => {
    expect(noOrphans('do 31 marca')).toBe('do 31 marca');
    expect(noOrphans('data i')).toBe('data i');
  });
});

describe('noOrphans — kilka jednoliterowych słów z rzędu', () => {
  it('przykleja każde z nich', () => {
    expect(noOrphans('a i w domu')).toBe('a i w domu');
  });
});
