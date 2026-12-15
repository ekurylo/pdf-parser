export type JsonTokenKind = 'key' | 'string' | 'number' | 'literal' | 'punctuation' | 'space';

export interface JsonToken {
  kind: JsonTokenKind;
  text: string;
}

const TOKEN_PATTERN =
  /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],:])|(\s+)/g;

/**
 * Dzieli jeden wiersz sformatowanego JSON-u na tokeny do kolorowania składni.
 * Zwraca dane, nie HTML — React renderuje je jako zwykły tekst w <span>.
 * Złożenie tekstów tokenów zawsze daje wiersz wejściowy.
 */
export function tokenizeJsonLine(line: string): JsonToken[] {
  const tokens: JsonToken[] = [];
  let cursor = 0;
  for (const match of line.matchAll(TOKEN_PATTERN)) {
    if (match.index > cursor) {
      tokens.push({ kind: 'punctuation', text: line.slice(cursor, match.index) });
    }
    const [whole, quoted, colon, numeric, literal, punctuation] = match;
    if (quoted !== undefined) {
      if (colon !== undefined) {
        tokens.push({ kind: 'key', text: quoted }, { kind: 'punctuation', text: colon });
      } else {
        tokens.push({ kind: 'string', text: quoted });
      }
    } else if (numeric !== undefined) {
      tokens.push({ kind: 'number', text: numeric });
    } else if (literal !== undefined) {
      tokens.push({ kind: 'literal', text: literal });
    } else if (punctuation !== undefined) {
      tokens.push({ kind: 'punctuation', text: punctuation });
    } else {
      tokens.push({ kind: 'space', text: whole });
    }
    cursor = match.index + whole.length;
  }
  if (cursor < line.length) tokens.push({ kind: 'punctuation', text: line.slice(cursor) });
  return tokens;
}
