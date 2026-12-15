import { HISTORY_LIMIT } from './limits';
import { type AnalysisResult, parseAnalysisResult } from './schema';

const STORAGE_KEY = 'pdf-insight:history:v1';

export interface HistoryEntry {
  id: string;
  savedAt: string;
  result: AnalysisResult;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * F-09: historia w localStorage. Dane z przeglądarki traktujemy jak niezaufane —
 * każdy wpis przechodzi tę samą walidację co odpowiedź API.
 */
export function loadHistory(storage: Storage = localStorage): HistoryEntry[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    const entries: HistoryEntry[] = [];
    for (const item of parsed) {
      if (!isRecord(item) || typeof item.id !== 'string' || typeof item.savedAt !== 'string') {
        continue;
      }
      const outcome = parseAnalysisResult(item.result);
      if (outcome.ok) entries.push({ id: item.id, savedAt: item.savedAt, result: outcome.data });
    }
    return entries.slice(0, HISTORY_LIMIT);
  } catch {
    return [];
  }
}

function persist(entries: HistoryEntry[], storage: Storage): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Brak miejsca lub tryb prywatny — historia jest dodatkiem, więc pomijamy zapis.
  }
}

export function addToHistory(
  result: AnalysisResult,
  storage: Storage = localStorage,
): HistoryEntry[] {
  const entry: HistoryEntry = {
    id: crypto.randomUUID(),
    savedAt: new Date().toISOString(),
    result,
  };
  const entries = [entry, ...loadHistory(storage)].slice(0, HISTORY_LIMIT);
  persist(entries, storage);
  return entries;
}

export function clearHistory(storage: Storage = localStorage): HistoryEntry[] {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // jw.
  }
  return [];
}
