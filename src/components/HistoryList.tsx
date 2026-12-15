import { useRef } from 'react';
import { formatDateTime, formatPages } from '../lib/format';
import type { HistoryEntry } from '../lib/history';
import { HISTORY_LIMIT } from '../lib/limits';
import type { AnalysisResult } from '../lib/schema';
import { ChevronIcon } from './icons';

interface HistoryListProps {
  entries: HistoryEntry[];
  onOpen: (result: AnalysisResult) => void;
  onClear: () => void;
}

/** F-09: ostatnie analizy zapisane lokalnie w przeglądarce. */
export function HistoryList({ entries, onOpen, onClear }: HistoryListProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  return (
    <section id="historia" aria-labelledby="historia-naglowek" className="history">
      <div className="history__header">
        <div className="history__heading">
          <h2 id="historia-naglowek" ref={headingRef} tabIndex={-1} className="h2">
            Historia analiz
          </h2>
          <span className="label">zapisana tylko w tej przeglądarce</span>
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              onClear();
              // Przycisk znika razem z listą — fokus zostaje w tej sekcji.
              headingRef.current?.focus();
            }}
          >
            Wyczyść historię
          </button>
        )}
      </div>
      {entries.length === 0 ? (
        <p className="history__empty">
          Nie masz jeszcze żadnych analiz. Ostatnie {HISTORY_LIMIT} wyników zapiszemy tylko w tej
          przeglądarce.
        </p>
      ) : (
        <ul className="panel rows">
          {entries.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                className="row history__item"
                onClick={() => {
                  onOpen(entry.result);
                }}
              >
                <span className="tag">{entry.result.document.type}</span>
                <span className="row__title">
                  {entry.result.document.title ?? entry.result.document.fileName}
                </span>
                <span className="row__meta">
                  {formatPages(entry.result.document.pages)} · {formatDateTime(entry.savedAt)}
                </span>
                <ChevronIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
