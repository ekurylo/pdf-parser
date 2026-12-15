import { tokenizeJsonLine } from '../lib/jsonTokens';

interface JsonViewProps {
  text: string;
  label: string;
}

/**
 * Podgląd JSON z kolorowaniem składni i numerami wierszy.
 * Tokeny trafiają do DOM jako tekst (bez dangerouslySetInnerHTML), więc treść z PDF
 * nie może wykonać się jako HTML.
 */
export function JsonView({ text, label }: JsonViewProps) {
  const lines = text.split('\n');
  return (
    // role="region": przewijany blok dostępny z klawiatury musi mieć rolę, by nazwa była czytana.
    <pre className="code" translate="no" tabIndex={0} role="region" aria-label={label}>
      {lines.map((line, lineIndex) => (
        // Wiersze nie zmieniają kolejności, więc indeks jest stabilnym kluczem.
        <span key={lineIndex} className="code__line">
          {tokenizeJsonLine(line).map((token, tokenIndex) => (
            <span key={tokenIndex} className={`tok tok--${token.kind}`}>
              {token.text}
            </span>
          ))}
          {'\n'}
        </span>
      ))}
    </pre>
  );
}
