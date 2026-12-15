import { useEffect, useRef } from 'react';
import type { AppError } from '../lib/errors';

interface ErrorPanelProps {
  error: AppError;
  canRetry: boolean;
  onRetry: () => void;
  onReset: () => void;
}

/** F-06: błąd z opcją ponowienia. */
export function ErrorPanel({ error, canRetry, onRetry, onReset }: ErrorPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section className="card panel panel--error" role="alert">
      <svg aria-hidden="true" width="44" height="44" viewBox="0 0 44 44" fill="none">
        <rect width="44" height="44" rx="12" fill="#ef44441f" />
        <path d="M22 13.5l10 17H12z" stroke="#f87171" strokeWidth="2" strokeLinejoin="round" />
        <path d="M22 20v5" stroke="#f87171" strokeWidth="2" strokeLinecap="round" />
        <circle cx="22" cy="27.6" r="1.2" fill="#f87171" />
      </svg>
      <div>
        <h1 ref={headingRef} tabIndex={-1} className="panel__title">
          {error.title}
        </h1>
        <p className="panel__text">{error.message}</p>
      </div>
      <div className="details">
        <span className="details__label">Szczegóły</span>
        <span className="details__value">
          {error.code}
          {error.details !== undefined && error.details !== '' ? ` · ${error.details}` : ''}
        </span>
      </div>
      <div className="panel__actions">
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
    </section>
  );
}
