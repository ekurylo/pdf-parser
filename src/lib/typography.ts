const NBSP = ' ';

/**
 * Polska typografia: jednoliterowe spójniki i przyimki (a, i, o, u, w, z) nie zostają
 * na końcu wiersza. Zamienia spację po nich na twardą. Tylko do wyświetlania —
 * dane w JSON zostają bez zmian.
 */
export function noOrphans(text: string): string {
  // Lookbehind nie „zjada" spacji, więc działa też dla kilku takich słów z rzędu („a i w domu").
  return text.replace(/(?<=^|[\s(„"])([aiouwzAIOUWZ]) (?=\S)/g, `$1${NBSP}`);
}
