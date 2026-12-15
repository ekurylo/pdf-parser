const NBSP = ' ';

export function noOrphans(text: string): string {
  return text.replace(/(?<=^|[\s(„"])([aiouwzAIOUWZ]) (?=\S)/g, `$1${NBSP}`);
}
