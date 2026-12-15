import { formatDateTime, formatPages } from '../lib/format';
import type { HistoryEntry } from '../lib/history';
import type { AnalysisResult } from '../lib/schema';

interface HistoryListProps {
  entries: HistoryEntry[];
  onOpen: (result: AnalysisResult) => void;
  onClear: () => void;
}

/** F-09: ostatnie analizy zapisane lokalnie w przeglądarce. */
export function HistoryList({ entries, onOpen, onClear }: HistoryListProps) {
  return (
    <section id="historia" aria-labelledby="historia-naglowek" className="history">
      <div className="history__header">
        <h2 id="historia-naglowek" className="section-title">
          Historia analiz
        </h2>
        {entries.length > 0 && (
          <button type="button" className="btn btn--ghost" onClick={onClear}>
            Wyczyść historię
          </button>
        )}
      </div>
      {entries.length === 0 ? (
        <div className="card empty">
          <strong>Nie masz jeszcze żadnych analiz</strong>
          <span>
            Ostatnie wyniki zapiszemy lokalnie w tej przeglądarce — nie trafiają na serwer.
          </span>
        </div>
      ) : (
        <ul className="history__list">
          {entries.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                className="history__item"
                onClick={() => {
                  onOpen(entry.result);
                }}
              >
                <span className="history__title">
                  {entry.result.document.title ?? entry.result.document.fileName}
                </span>
                <span className="history__meta">
                  {entry.result.document.type} · {formatPages(entry.result.document.pages)} ·{' '}
                  {formatDateTime(entry.savedAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
