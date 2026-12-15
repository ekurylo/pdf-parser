import { describe, expect, it } from 'vitest';
import { parseAiOutput, parseAnalysisResult, parseModelOutput } from './schema';

function validResult(): Record<string, unknown> {
  return {
    document: {
      fileName: 'umowa.pdf',
      pages: 4,
      language: 'pl',
      type: 'umowa',
      title: 'Umowa serwisowa',
      date: '2026-09-01',
    },
    summary: 'Umowa określa zasady świadczenia usług serwisowych.',
    keyPoints: ['Okres umowy 12 mies.', 'Płatność w 14 dni', 'SLA 99,5%'],
    entities: { organizations: ['Przykład sp. z o.o.'], people: [] },
    amounts: [{ value: 12500, currency: 'PLN', context: 'wynagrodzenie' }],
    dates: [{ date: '2026-10-01', context: 'termin płatności' }],
    keywords: ['serwis', 'SLA'],
  };
}

function withPatch(patch: Record<string, unknown>): Record<string, unknown> {
  return { ...validResult(), ...patch };
}

describe('parseAnalysisResult', () => {
  it('akceptuje przykład z briefu', () => {
    expect(parseAnalysisResult(validResult()).ok).toBe(true);
  });

  it('akceptuje null w polach opcjonalnych i puste tablice', () => {
    const doc = {
      fileName: 'a.pdf',
      pages: 1,
      language: 'pl',
      type: 'inne',
      title: null,
      date: null,
    };
    const outcome = parseAnalysisResult(
      withPatch({ document: doc, amounts: [], dates: [], keywords: [] }),
    );
    expect(outcome.ok).toBe(true);
  });

  it('usuwa pola spoza schematu — dodatkowe pola dodajemy jawnie w schemacie (meta)', () => {
    const outcome = parseAnalysisResult(withPatch({ extra: { foo: 1 } }));
    expect(outcome.ok).toBe(true);
    expect(outcome.ok && 'extra' in outcome.data).toBe(false);
  });

  it('przepuszcza zadeklarowane dodatkowe pole meta', () => {
    const meta = {
      analyzedAt: '2026-12-15T13:02:11Z',
      model: 'gemini',
      ocrPages: [11],
      truncated: false,
      warnings: [],
    };
    const outcome = parseAnalysisResult(withPatch({ meta }));
    expect(outcome.ok && outcome.data.meta).toEqual(meta);
  });

  it('odrzuca wynik bez wymaganego pola (pól nie można usuwać)', () => {
    const { keywords: _removed, ...rest } = validResult();
    expect(parseAnalysisResult(rest).ok).toBe(false);
  });

  it.each([
    ['datę spoza ISO 8601', { dates: [{ date: '01.10.2026', context: 'termin' }] }],
    ['nieistniejącą datę', { dates: [{ date: '2026-02-30', context: 'termin' }] }],
    ['walutę spoza ISO 4217', { amounts: [{ value: 1, currency: 'zł', context: 'kwota' }] }],
    ['kwotę jako tekst', { amounts: [{ value: '12 500,00', currency: 'PLN', context: 'kwota' }] }],
    ['za mało kluczowych punktów', { keyPoints: ['jeden', 'dwa'] }],
    ['za dużo kluczowych punktów', { keyPoints: ['1', '2', '3', '4', '5', '6', '7', '8'] }],
    ['puste podsumowanie', { summary: '   ' }],
  ])('odrzuca %s', (_name, patch) => {
    expect(parseAnalysisResult(withPatch(patch)).ok).toBe(false);
  });

  it('odrzuca nieznany typ dokumentu i język spoza ISO 639-1', () => {
    const base = validResult().document as Record<string, unknown>;
    expect(parseAnalysisResult(withPatch({ document: { ...base, type: 'paragon' } })).ok).toBe(
      false,
    );
    expect(parseAnalysisResult(withPatch({ document: { ...base, language: 'polski' } })).ok).toBe(
      false,
    );
  });

  it('zwraca czytelny opis błędu ze ścieżką pola', () => {
    const outcome = parseAnalysisResult(
      withPatch({ amounts: [{ value: 1, currency: 'zł', context: 'kwota' }] }),
    );
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.error).toContain('amounts.0.currency');
  });
});

describe('parseAiOutput', () => {
  it('nie wymaga fileName ani pages — te pola dopisuje kod, nie model', () => {
    const { document, ...rest } = validResult();
    const { fileName: _f, pages: _p, ...aiDocument } = document as Record<string, unknown>;
    expect(parseAiOutput({ ...rest, document: aiDocument }).ok).toBe(true);
  });

  it('odrzuca odpowiedź, która nie jest obiektem', () => {
    expect(parseAiOutput('to nie JSON').ok).toBe(false);
    expect(parseAiOutput(null).ok).toBe(false);
  });
});

describe('parseModelOutput', () => {
  it('odrzuca nieistniejący kod waluty tylko w odpowiedzi modelu', () => {
    const patch = { amounts: [{ value: 1, currency: 'XYZ', context: 'kwota' }] };
    expect(parseModelOutput(withPatch(patch)).ok).toBe(false);
    // W widoku i w historii liczy się sam format — lista kodów zależy od przeglądarki.
    expect(parseAnalysisResult(withPatch(patch)).ok).toBe(true);
  });
});
