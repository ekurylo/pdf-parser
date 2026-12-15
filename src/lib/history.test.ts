import { describe, expect, it } from 'vitest';
import { addToHistory, clearHistory, loadHistory } from './history';
import { HISTORY_LIMIT } from './limits';
import type { AnalysisResult } from './schema';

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
