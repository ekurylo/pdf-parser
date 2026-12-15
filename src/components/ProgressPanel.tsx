import { useEffect, useRef, useState } from 'react';
import { formatBytes, formatPages } from '../lib/format';
import type { AnalysisState } from '../lib/useAnalysis';

type WorkingState = Extract<AnalysisState, { status: 'working' }>;
type StepStatus = 'done' | 'active' | 'pending';

interface ProgressPanelProps {
  state: WorkingState;
  onCancel: () => void;
}

function StepIcon({ status }: { status: StepStatus }) {
  if (status === 'done') {
    return (
      <svg role="img" aria-label="Gotowe" width="22" height="22" viewBox="0 0 22 22" fill="none">
        <circle cx="11" cy="11" r="11" fill="#16a34a" />
        <path
          d="M6.5 11.3l3 3 6-6.3"
          stroke="#fff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (status === 'active') {
    return (
      <svg
        role="img"
        aria-label="W toku"
        className="spinner"
        width="22"
        height="22"
        viewBox="0 0 22 22"
        fill="none"
      >
        <circle cx="11" cy="11" r="9.5" stroke="#404040" strokeWidth="3" />
        <path
          d="M11 1.5a9.5 9.5 0 0 1 9.5 9.5"
          stroke="#ff4c25"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg role="img" aria-label="Oczekuje" width="22" height="22" viewBox="0 0 22 22" fill="none">
      <circle cx="11" cy="11" r="9.5" stroke="#737373" strokeWidth="2" strokeDasharray="3 3" />
    </svg>
  );
}

function useElapsedSeconds(): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  return seconds;
}

/** F-06: stan ładowania z opisem, co się właśnie dzieje. */
export function ProgressPanel({ state, onCancel }: ProgressPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const elapsed = useElapsedSeconds();
  const reading = state.step === 'reading';

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const readLabel =
    state.pages === null
      ? 'Odczyt tekstu z dokumentu'
      : `Odczytano tekst: ${formatPages(state.pages)}${
          state.scanPages > 0 ? ` (w tym skany: ${state.scanPages})` : ''
        }`;
  const fragments =
    state.progress !== null && state.progress.total > 1
      ? ` — część ${state.progress.current} z ${state.progress.total}`
      : '';

  const steps: { label: string; status: StepStatus }[] = [
    { label: readLabel, status: reading ? 'active' : 'done' },
    { label: `Analiza AI${fragments}`, status: reading ? 'pending' : 'active' },
    { label: 'Sprawdzenie zgodności ze schematem', status: 'pending' },
  ];

  return (
    <section className="card panel" aria-busy="true">
      <div>
        <p className="mono-label">
          {state.fileName} · {formatBytes(state.fileSize)}
        </p>
        <h1 ref={headingRef} tabIndex={-1} className="panel__title">
          Analizujemy dokument…
        </h1>
      </div>
      <div className="progress" role="progressbar" aria-label="Postęp analizy">
        <div className="progress__bar" />
      </div>
      <ol className="progress-steps" aria-live="polite">
        {steps.map((step) => (
          <li
            key={step.label}
            className={`progress-steps__item progress-steps__item--${step.status}`}
          >
            <StepIcon status={step.status} />
            <span>{step.label}</span>
          </li>
        ))}
      </ol>
      <p className="panel__hint">Zwykle trwa to 10–20 sekund. Minęło: {elapsed} s.</p>
      <button type="button" className="btn btn--secondary btn--start" onClick={onCancel}>
        Anuluj
      </button>
    </section>
  );
}
