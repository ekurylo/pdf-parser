import { CHUNK_CHARS, MAX_CHUNKS } from './limits';

/**
 * Usuwa linie powtarzające się na większości stron (nagłówki i stopki),
 * żeby nie marnować limitu tokenów. Numery stron różnią się cyfrą, więc porównujemy
 * linie po zamianie cyfr na znak „#".
 */
export function stripRepeatedLines(pageTexts: string[]): string[] {
  if (pageTexts.length < 4) return pageTexts;

  const normalize = (line: string): string => line.trim().replace(/\d+/g, '#');
  const counts = new Map<string, number>();
  for (const pageText of pageTexts) {
    const unique = new Set(pageText.split('\n').map(normalize));
    for (const line of unique) {
      if (line.length >= 4) counts.set(line, (counts.get(line) ?? 0) + 1);
    }
  }

  const threshold = Math.ceil(pageTexts.length * 0.6);
  return pageTexts.map((pageText) =>
    pageText
      .split('\n')
      .filter((line) => (counts.get(normalize(line)) ?? 0) < threshold)
      .join('\n'),
  );
}

export interface ChunkPlan {
  chunks: string[];
  /** true, gdy dokument nie zmieścił się w limicie fragmentów i końcówka została pominięta. */
  truncated: boolean;
}

/**
 * F-08: dzieli dokument na fragmenty. Tniemy na granicach stron (a bardzo długie strony
 * dodatkowo na kawałki), każda strona dostaje znacznik [Strona N].
 */
/**
 * F-08 + F-10: przypisuje obraz zeskanowanej strony do fragmentu, w którym leży ta strona.
 * Skan nie ma tekstu, więc nie ma też znacznika [Strona N] — liczy się zakres stron
 * fragmentu: obraz trafia do pierwszego fragmentu, który kończy się na tej stronie lub dalej.
 */
export function assignScansToChunks<T extends { page: number }>(
  chunks: string[],
  scans: T[],
  tailDropped = false,
): T[][] {
  const lastPages = chunks.map((chunk) => {
    const pages = [...chunk.matchAll(/\[Strona (\d+)\]/g)].map((match) => Number(match[1]));
    return pages.length > 0 ? Math.max(...pages) : 0;
  });
  const assigned: T[][] = chunks.map(() => []);
  for (const scan of scans) {
    const index = lastPages.findIndex((lastPage) => lastPage >= scan.page);
    if (index === -1 && tailDropped) continue;
    assigned[index === -1 ? chunks.length - 1 : index]?.push(scan);
  }
  return assigned;
}

export function planChunks(
  pageTexts: string[],
  chunkChars = CHUNK_CHARS,
  maxChunks = MAX_CHUNKS,
): ChunkPlan {
  const pieces: string[] = [];
  pageTexts.forEach((pageText, index) => {
    const trimmed = pageText.trim();
    if (trimmed === '') return;
    const labelled = `[Strona ${index + 1}]\n${trimmed}`;
    for (let start = 0; start < labelled.length; start += chunkChars) {
      pieces.push(labelled.slice(start, start + chunkChars));
    }
  });

  const chunks: string[] = [];
  let current = '';
  for (const piece of pieces) {
    if (current !== '' && current.length + piece.length + 2 > chunkChars) {
      chunks.push(current);
      current = '';
    }
    current = current === '' ? piece : `${current}\n\n${piece}`;
  }
  if (current !== '') chunks.push(current);

  return { chunks: chunks.slice(0, maxChunks), truncated: chunks.length > maxChunks };
}
