import { tokenizeJsonLine } from '../lib/jsonTokens';

interface JsonViewProps {
  text: string;
  label: string;
}

export function JsonView({ text, label }: JsonViewProps) {
  const lines = text.split('\n');
  return (
    // Tokeny renderujemy jako tekst, bez dangerouslySetInnerHTML: treść PDF nie wykona się jako HTML.
    <pre className="code" translate="no" tabIndex={0} role="region" aria-label={label}>
      {lines.map((line, lineIndex) => (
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
