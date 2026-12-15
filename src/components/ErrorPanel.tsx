import { useEffect, useRef } from 'react';
import type { AppError } from '../lib/errors';
import { FileRow } from './FileRow';

interface ErrorPanelProps {
  error: AppError;
  fileName: string | null;
  canRetry: boolean;
  onRetry: () => void;
  onReset: () => void;
}

/** F-06: błąd z opcją ponowienia. */
export function ErrorPanel({ error, fileName, canRetry, onRetry, onReset }: ErrorPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    // Fokus trafia na tytuł (czytnik go odczyta), a treść ogłasza osobny alert —
    // bez przycisków i bez czytania tego samego dwa razy.
    <section className="panel dialog" aria-labelledby="blad-tytul">
      {fileName !== null && <FileRow name={fileName} />}
      <div className="dialog__body">
        <div className="dialog__text">
          <p className="micro micro--error">Błąd</p>
          <h1 id="blad-tytul" ref={headingRef} tabIndex={-1} className="h2">
            {error.title}
          </h1>
          <p className="dialog__message" role="alert">
            {error.message}
          </p>
        </div>
        <p className="details">
          <span className="visually-hidden">Szczegóły: </span>
          <span className="details__value">
            {error.code}
            {error.details !== undefined && error.details !== '' ? ` · ${error.details}` : ''}
          </span>
        </p>
        <div className="dialog__actions">
          {canRetry && (
            <button type="button" className="btn btn--primary" onClick={onRetry}>
              Spróbuj ponownie
            </button>
          )}
          <button
            type="button"
            className={canRetry ? 'btn btn--secondary' : 'btn btn--primary'}
            onClick={onReset}
          >
            Wybierz inny plik
          </button>
        </div>
      </div>
    </section>
  );
}
