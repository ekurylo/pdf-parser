import { describe, expect, it } from 'vitest';
import { jsonFileName } from './download';
import { AppError } from './errors';
import { formatAmount, formatBytes, formatPages } from './format';
import { addToHistory, clearHistory, loadHistory } from './history';
import { HISTORY_LIMIT, MAX_FILE_BYTES } from './limits';
import type { AnalysisResult } from './schema';
import { assignScansToChunks, planChunks, stripRepeatedLines } from './text';
import { validatePdfFile } from './validateFile';

const PDF_HEADER = '%PDF-1.7\n';

function pdfFile(name: string, content: string, type = 'application/pdf'): File {
  return new File([content], name, { type });
}

async function errorCode(promise: Promise<void>): Promise<string> {
  try {
    await promise;
    return 'OK';
  } catch (error) {
    return error instanceof AppError ? error.code : 'OTHER';
  }
}

describe('validatePdfFile (F-01)', () => {
  it('akceptuje prawidłowy plik PDF', async () => {
    expect(await errorCode(validatePdfFile(pdfFile('a.pdf', PDF_HEADER)))).toBe('OK');
  });

  it('odrzuca plik o innym rozszerzeniu i typie', async () => {
    expect(await errorCode(validatePdfFile(pdfFile('a.txt', PDF_HEADER, 'text/plain')))).toBe(
      'NOT_PDF',
    );
  });

  it('odrzuca plik udający PDF (zła sygnatura)', async () => {
    expect(await errorCode(validatePdfFile(pdfFile('a.pdf', 'MZ to jest exe')))).toBe('NOT_PDF');
  });

  it('odrzuca pusty plik i plik powyżej 10 MB', async () => {
    expect(await errorCode(validatePdfFile(pdfFile('a.pdf', '')))).toBe('FILE_EMPTY');
    const big = pdfFile('a.pdf', PDF_HEADER + 'x'.repeat(MAX_FILE_BYTES));
    expect(await errorCode(validatePdfFile(big))).toBe('FILE_TOO_LARGE');
  });
});

describe('stripRepeatedLines', () => {
  it('usuwa nagłówki i stopki powtarzające się na większości stron', () => {
    const bodies = ['Definicje', 'Przedmiot umowy', 'Harmonogram', 'Wynagrodzenie', 'Podpisy'];
    const pages = bodies.map(
      (body, index) => `Umowa nr 14/2026 POUFNE\n${body}\nStrona ${index + 1} z 5`,
    );
    const stripped = stripRepeatedLines(pages);
    expect(stripped[0]).toBe('Definicje');
    expect(stripped.join('\n')).not.toContain('POUFNE');
    expect(stripped.join('\n')).not.toContain('z 5');
  });

  it('nie rusza krótkich dokumentów', () => {
    const pages = ['Nagłówek\nA', 'Nagłówek\nB'];
    expect(stripRepeatedLines(pages)).toEqual(pages);
  });
});

describe('planChunks (F-08)', () => {
  it('krótki dokument trafia do jednego fragmentu ze znacznikami stron', () => {
    const plan = planChunks(['Pierwsza', '', 'Trzecia'], 1000, 6);
    expect(plan.chunks).toHaveLength(1);
    expect(plan.chunks[0]).toContain('[Strona 1]');
    expect(plan.chunks[0]).toContain('[Strona 3]');
    expect(plan.chunks[0]).not.toContain('[Strona 2]');
    expect(plan.truncated).toBe(false);
  });

  it('dzieli długi dokument na granicach stron, nie przekraczając limitu', () => {
    const pages = Array.from({ length: 10 }, () => 'x'.repeat(300));
    const plan = planChunks(pages, 1000, 6);
    expect(plan.chunks.length).toBeGreaterThan(1);
    expect(plan.chunks.every((chunk) => chunk.length <= 1000)).toBe(true);
  });

  it('tnie stronę dłuższą niż limit i oznacza obcięcie zbyt długiego dokumentu', () => {
    const plan = planChunks(['y'.repeat(5000)], 1000, 3);
    expect(plan.chunks).toHaveLength(3);
    expect(plan.truncated).toBe(true);
  });
});

describe('history (F-09)', () => {
  const result: AnalysisResult = {
    document: {
      fileName: 'a.pdf',
      pages: 1,
      language: 'pl',
      type: 'inne',
      title: null,
      date: null,
    },
    summary: 'Krótki dokument testowy.',
    keyPoints: ['a', 'b', 'c'],
    entities: { organizations: [], people: [] },
    amounts: [],
    dates: [],
    keywords: [],
  };

  it('zapisuje, wczytuje i czyści historię z limitem wpisów', () => {
    clearHistory();
    for (let index = 0; index < HISTORY_LIMIT + 3; index += 1) addToHistory(result);
    expect(loadHistory()).toHaveLength(HISTORY_LIMIT);
    expect(clearHistory()).toEqual([]);
    expect(loadHistory()).toEqual([]);
  });

  it('ignoruje uszkodzone lub zmanipulowane dane w localStorage', () => {
    localStorage.setItem('pdf-insight:history:v1', '{nie json');
    expect(loadHistory()).toEqual([]);
    localStorage.setItem(
      'pdf-insight:history:v1',
      JSON.stringify([{ id: '1', savedAt: '2026-01-01', result: { summary: 'brak pól' } }]),
    );
    expect(loadHistory()).toEqual([]);
  });
});

describe('formatowanie i nazwy plików', () => {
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

  it('buduje bezpieczną nazwę pliku .json', () => {
    expect(jsonFileName('Umowa 14/2026 (final).PDF')).toBe('Umowa-14-2026-final.insight.json');
    expect(jsonFileName('.pdf')).toBe('dokument.insight.json');
  });
});

describe('assignScansToChunks', () => {
  it('dołącza skan do fragmentu, w którym leży jego strona', () => {
    const chunks = ['[Strona 1]\na\n\n[Strona 2]\nb', '[Strona 4]\nc\n\n[Strona 6]\nd'];
    const scans = [{ page: 3 }, { page: 5 }, { page: 9 }, { page: 2 }];
    expect(assignScansToChunks(chunks, scans)).toEqual([
      [{ page: 2 }],
      [{ page: 3 }, { page: 5 }, { page: 9 }],
    ]);
    expect(assignScansToChunks(chunks, scans, true)).toEqual([
      [{ page: 2 }],
      [{ page: 3 }, { page: 5 }],
    ]);
  });
});
