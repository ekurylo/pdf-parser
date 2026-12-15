import { type ReactNode, useEffect, useRef, useState } from 'react';
import { downloadJson, jsonFileName, toJsonText } from '../lib/download';
import { formatAmount, formatDateTime } from '../lib/format';
import type { AnalysisResult } from '../lib/schema';
import { noOrphans } from '../lib/typography';
import { CheckIcon, DownloadIcon } from './icons';
import { JsonView } from './JsonView';

interface ResultViewProps {
  result: AnalysisResult;
}

type View = 'data' | 'json';
type CopyState = 'idle' | 'copied' | 'failed';

function EmptyValue() {
  return <p className="empty-value">Nie znaleziono w dokumencie.</p>;
}

function Chips({ items, mono = false }: { items: string[]; mono?: boolean }) {
  if (items.length === 0) return <EmptyValue />;
  return (
    <ul className="chips">
      {items.map((item, index) => (
        // Model może zwrócić powtórzone pozycje — sam tekst nie jest unikalnym kluczem.
        <li key={`${index}-${item}`} className={mono ? 'chip chip--mono' : 'chip'}>
          {item}
        </li>
      ))}
    </ul>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section className="sec">
      <div className="sec__head">
        <h2 className="micro">{title}</h2>
        {count !== undefined && count > 0 && <span className="sec__count">{count}</span>}
      </div>
      <div className="sec__body">{children}</div>
    </section>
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
    <ul className="note note--info">
      {notices.map((notice, index) => (
        <li key={`${index}-${notice}`}>{noOrphans(notice)}</li>
      ))}
    </ul>
  );
}

function DocumentMeta({ result }: ResultViewProps) {
  const { document: doc, meta } = result;
  const rows: [string, string][] = [
    ['Typ', doc.type],
    ['Język', doc.language],
    ['Strony', String(doc.pages)],
    ['Data dokumentu', doc.date ?? 'brak'],
  ];
  if (meta !== undefined) {
    if (meta.ocrPages.length > 0)
      rows.push(['Odczytane z obrazu', `str. ${meta.ocrPages.join(', ')}`]);
    rows.push(['Model', meta.model], ['Analiza', formatDateTime(meta.analyzedAt)]);
  }
  return (
    <aside className="panel meta" aria-label="Informacje o dokumencie">
      <h2 className="micro">Dokument</h2>
      <dl className="meta__list">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

function DataView({ result }: ResultViewProps) {
  // Oś czasu jest chronologiczna tylko w widoku; kolejność w JSON zostaje taka, jak zwrócił model.
  const timeline = [...result.dates].sort((a, b) => a.date.localeCompare(b.date));
  const entityCount = result.entities.organizations.length + result.entities.people.length;
  return (
    <div className="sections">
      <Section title="Podsumowanie">
        <p className="summary">{noOrphans(result.summary)}</p>
      </Section>

      <Section title="Kluczowe punkty" count={result.keyPoints.length}>
        <ul className="points">
          {result.keyPoints.map((point, index) => (
            <li key={`${index}-${point}`}>{noOrphans(point)}</li>
          ))}
        </ul>
      </Section>

      <Section title="Kwoty" count={result.amounts.length}>
        {result.amounts.length === 0 ? (
          <EmptyValue />
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Kontekst</th>
                  <th scope="col" className="table__num">
                    Kwota
                  </th>
                  <th scope="col" className="table__cur">
                    <span className="visually-hidden">Waluta</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.amounts.map((amount, index) => (
                  // Te same kwoty mogą się powtarzać, więc klucz zawiera indeks.
                  <tr key={`${index}-${amount.value}-${amount.currency}`}>
                    <td>{amount.context}</td>
                    <td className="table__num">{formatAmount(amount.value)}</td>
                    <td className="table__cur">{amount.currency}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Daty" count={timeline.length}>
        {timeline.length === 0 ? (
          <EmptyValue />
        ) : (
          <ol className="timeline">
            {timeline.map((entry, index) => (
              <li key={`${index}-${entry.date}`}>
                <time dateTime={entry.date}>{entry.date}</time>
                <span>{entry.context}</span>
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section title="Podmioty" count={entityCount}>
        <div className="group">
          <h3 className="label">Organizacje</h3>
          <Chips items={result.entities.organizations} />
        </div>
        <div className="group">
          <h3 className="label">Osoby</h3>
          <Chips items={result.entities.people} />
        </div>
      </Section>

      <Section title="Słowa kluczowe" count={result.keywords.length}>
        <Chips items={result.keywords} mono />
      </Section>
    </div>
  );
}

/** F-05: czytelne wyniki, podgląd JSON i pobranie pliku .json. */
export function ResultView({ result }: ResultViewProps) {
  const [view, setView] = useState<View>('data');
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const copyTimerRef = useRef<number | undefined>(undefined);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      window.clearTimeout(copyTimerRef.current);
    };
  }, []);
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
    // Kolejny klik zaczyna odliczanie od nowa, zamiast dać się skasować staremu timerowi.
    if (!mountedRef.current) return;
    window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopyState('idle');
    }, 2500);
  }

  const copyLabel =
    copyState === 'copied'
      ? 'Skopiowano'
      : copyState === 'failed'
        ? 'Nie udało się skopiować'
        : 'Kopiuj JSON';

  const jsonText = toJsonText(result);

  return (
    <div className="result">
      <div className="result-header">
        <div className="result-header__info">
          <p className="mono-note">{doc.fileName}</p>
          <h1 ref={headingRef} tabIndex={-1} className="h1 result-header__title">
            {noOrphans(doc.title ?? doc.fileName)}
          </h1>
        </div>
        <div className="result-header__actions">
          <button type="button" className="btn btn--secondary" onClick={() => void copyJson()}>
            {copyState === 'copied' && (
              <span className="btn__ok">
                <CheckIcon />
              </span>
            )}
            <span aria-live="polite">{copyLabel}</span>
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              downloadJson(result);
            }}
          >
            <DownloadIcon />
            Pobierz .json
          </button>
        </div>
      </div>

      <Notices result={result} />

      <div className="tabs" role="group" aria-label="Widok wyniku">
        <button
          type="button"
          className="tab"
          aria-pressed={view === 'data'}
          onClick={() => {
            setView('data');
          }}
        >
          Wyniki
        </button>
        <button
          type="button"
          className="tab"
          aria-pressed={view === 'json'}
          onClick={() => {
            setView('json');
          }}
        >
          Podgląd JSON
        </button>
      </div>

      {view === 'data' ? (
        <div className="result__grid">
          <DataView result={result} />
          <DocumentMeta result={result} />
        </div>
      ) : (
        <section className="panel">
          <div className="panel__head">
            <span className="mono-note">{jsonFileName(doc.fileName)}</span>
            <span className="label">zgodny ze schematem</span>
          </div>
          <JsonView text={jsonText} label="Wynik w formacie JSON" />
        </section>
      )}
    </div>
  );
}
