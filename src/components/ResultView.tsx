import { useEffect, useRef, useState } from 'react';
import { downloadJson, toJsonText } from '../lib/download';
import { formatAmount, formatPages } from '../lib/format';
import type { AnalysisResult } from '../lib/schema';

interface ResultViewProps {
  result: AnalysisResult;
}

type View = 'data' | 'json';
type CopyState = 'idle' | 'copied' | 'failed';

function EmptyValue() {
  return <p className="muted">Nie znaleziono w dokumencie.</p>;
}

function Chips({ items, mono = false }: { items: string[]; mono?: boolean }) {
  if (items.length === 0) return <EmptyValue />;
  return (
    <ul className={mono ? 'chips chips--mono' : 'chips'}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function Notices({ result }: ResultViewProps) {
  const ocrPages = result.meta?.ocrPages ?? [];
  const notices = [...(result.meta?.warnings ?? [])];
  if (ocrPages.length > 0) {
    notices.unshift(
      `Strony bez warstwy tekstowej (${ocrPages.join(', ')}) zostały odczytane z obrazu przez model AI.`,
    );
  }
  if (notices.length === 0) return null;
  return (
    <div className="notice notice--info">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
        <path
          d="M10 2.5l6 2.3v4.4c0 3.7-2.5 6.9-6 8.3-3.5-1.4-6-4.6-6-8.3V4.8z"
          stroke="#60a5fa"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M7.3 10l1.9 1.9 3.5-3.7"
          stroke="#60a5fa"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <ul className="notice__list">
        {notices.map((notice) => (
          <li key={notice}>{notice}</li>
        ))}
      </ul>
    </div>
  );
}

function DataView({ result }: ResultViewProps) {
  return (
    <div className="stack">
      <section className="card">
        <h2 className="section-title">Podsumowanie</h2>
        <p className="summary">{result.summary}</p>
      </section>

      <div className="grid-2">
        <section className="card">
          <h2 className="section-title">Kluczowe punkty</h2>
          <ul className="key-points">
            {result.keyPoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="section-title">Podmioty</h2>
          <h3 className="sub-title">Organizacje</h3>
          <Chips items={result.entities.organizations} />
          <h3 className="sub-title">Osoby</h3>
          <Chips items={result.entities.people} />
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2 className="section-title">Kwoty</h2>
          {result.amounts.length === 0 ? (
            <EmptyValue />
          ) : (
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col" className="table__num">
                      Kwota
                    </th>
                    <th scope="col">Waluta</th>
                    <th scope="col">Kontekst</th>
                  </tr>
                </thead>
                <tbody>
                  {result.amounts.map((amount, index) => (
                    // Te same kwoty mogą się powtarzać, więc klucz zawiera indeks.
                    <tr key={`${index}-${amount.value}-${amount.currency}`}>
                      <td className="table__num mono">{formatAmount(amount.value)}</td>
                      <td>{amount.currency}</td>
                      <td>{amount.context}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="card">
          <h2 className="section-title">Daty</h2>
          {result.dates.length === 0 ? (
            <EmptyValue />
          ) : (
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Data</th>
                    <th scope="col">Kontekst</th>
                  </tr>
                </thead>
                <tbody>
                  {result.dates.map((entry, index) => (
                    <tr key={`${index}-${entry.date}`}>
                      <td className="mono nowrap">{entry.date}</td>
                      <td>{entry.context}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <h2 className="section-title">Słowa kluczowe</h2>
        <Chips items={result.keywords} mono />
      </section>
    </div>
  );
}

/** F-05: czytelne wyniki, podgląd JSON i pobranie pliku .json. */
export function ResultView({ result }: ResultViewProps) {
  const [view, setView] = useState<View>('data');
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { document: doc } = result;

  useEffect(() => {
    headingRef.current?.focus();
  }, [result]);

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(toJsonText(result));
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
    window.setTimeout(() => {
      setCopyState('idle');
    }, 2500);
  }

  const copyLabel =
    copyState === 'copied'
      ? 'Skopiowano'
      : copyState === 'failed'
        ? 'Nie udało się skopiować'
        : 'Kopiuj JSON';

  return (
    <div className="stack">
      <div className="result-header">
        <div className="result-header__info">
          <p className="mono-label">{doc.fileName}</p>
          <h1 ref={headingRef} tabIndex={-1} className="result-header__title">
            {doc.title ?? doc.fileName}
          </h1>
          <ul className="badges" aria-label="Informacje o dokumencie">
            <li className="badge badge--dark">{doc.type}</li>
            <li className="badge">język: {doc.language}</li>
            <li className="badge">{formatPages(doc.pages)}</li>
            <li className="badge">data: {doc.date ?? 'brak'}</li>
          </ul>
        </div>
        <div className="result-header__actions">
          <button type="button" className="btn btn--secondary" onClick={() => void copyJson()}>
            <span aria-live="polite">{copyLabel}</span>
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              downloadJson(result);
            }}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path
                d="M9 3v8m0 0L5.5 7.5M9 11l3.5-3.5M3.5 14.5h11"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Pobierz .json
          </button>
        </div>
      </div>

      <Notices result={result} />

      <div className="segmented" role="group" aria-label="Widok wyniku">
        <button
          type="button"
          className="segmented__button"
          aria-pressed={view === 'data'}
          onClick={() => {
            setView('data');
          }}
        >
          Wyniki
        </button>
        <button
          type="button"
          className="segmented__button"
          aria-pressed={view === 'json'}
          onClick={() => {
            setView('json');
          }}
        >
          Podgląd JSON
        </button>
      </div>

      {view === 'data' ? (
        <DataView result={result} />
      ) : (
        // React wstawia tekst jako tekst (bez dangerouslySetInnerHTML), więc treść z PDF nie wykona się jako HTML.
        <pre className="json" tabIndex={0} aria-label="Wynik w formacie JSON">
          {toJsonText(result)}
        </pre>
      )}
    </div>
  );
}
