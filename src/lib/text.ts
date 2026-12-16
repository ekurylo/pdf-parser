import { CHUNK_CHARS, HEADER_FOOTER_LINES, MAX_CHUNKS } from './limits';

// Nagłówki i stopki stoją na brzegach strony: sprawdzamy tylko kilka pierwszych i ostatnich linii,
// żeby nie usuwać treści, która na wielu stronach ma podobną budowę (np. wiersze raportu).
export function stripRepeatedLines(pageTexts: string[]): string[] {
  if (pageTexts.length < 4) return pageTexts;

  const normalize = (line: string): string => line.trim().replace(/\d+/g, '#');
  const edgeIndexes = (lines: string[]): Set<number> => {
    const filled = lines.flatMap((line, index) => (line.trim() === '' ? [] : [index]));
    return new Set([
      ...filled.slice(0, HEADER_FOOTER_LINES),
      ...filled.slice(-HEADER_FOOTER_LINES),
    ]);
  };

  const pages = pageTexts.map((pageText) => {
    const lines = pageText.split('\n');
    return { lines, edges: edgeIndexes(lines) };
  });

  const counts = new Map<string, number>();
  for (const { lines, edges } of pages) {
    const unique = new Set([...edges].map((index) => normalize(lines[index] ?? '')));
    for (const line of unique) {
      if (line.length >= 4) counts.set(line, (counts.get(line) ?? 0) + 1);
    }
  }

  const threshold = Math.ceil(pageTexts.length * 0.6);
  return pages.map(({ lines, edges }) =>
    lines
      .filter((line, index) => !edges.has(index) || (counts.get(normalize(line)) ?? 0) < threshold)
      .join('\n'),
  );
}

export interface ChunkPlan {
  chunks: string[];
  truncated: boolean;
}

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
