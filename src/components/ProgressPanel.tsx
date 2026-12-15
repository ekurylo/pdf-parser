import { useEffect, useRef, useState } from 'react';
import { formatBytes, formatPages } from '../lib/format';
import type { AnalysisState } from '../lib/useAnalysis';
import { FileRow } from './FileRow';

type WorkingState = Extract<AnalysisState, { status: 'working' }>;
type StepStatus = 'done' | 'active' | 'pending';

interface ProgressPanelProps {
  state: WorkingState;
  onCancel: () => void;
}

function StepIcon({ status }: { status: StepStatus }) {
  if (status === 'done') {
    return (
      <svg role="img" aria-label="Gotowe" width="20" height="20" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="9.25" stroke="#4ade80" strokeWidth="1.5" />
        <path
          d="M6.3 10.3l2.5 2.5 5-5.3"
          stroke="#4ade80"
          strokeWidth="1.6"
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
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
      >
        <circle cx="10" cy="10" r="8.5" stroke="#404040" strokeWidth="2" />
        <path
          d="M10 1.5a8.5 8.5 0 018.5 8.5"
          stroke="#ff4c25"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg role="img" aria-label="Oczekuje" width="20" height="20" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="9.25" stroke="#737373" strokeWidth="1.5" />
    </svg>
  );
}

/** Sekundy od rozpoczęcia bieżącego kroku; zmiana `stepKey` zeruje licznik. */
function useElapsedSeconds(stepKey: string): number {
  const [now, setNow] = useState(() => Date.now());
  const [start, setStart] = useState(() => ({ key: stepKey, at: Date.now() }));
  // Nowy krok = nowy punkt startu (wzorzec „stan zależny od propsów", bez efektu).
  if (start.key !== stepKey) setStart({ key: stepKey, at: now });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  return Math.max(0, Math.floor((now - start.at) / 1000));
}

/** F-06: stan ładowania z opisem, co się właśnie dzieje. */
export function ProgressPanel({ state, onCancel }: ProgressPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const reading = state.step === 'reading';
  const elapsed = useElapsedSeconds(state.step);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const readDetail =
    state.pages === null
      ? null
      : `${formatPages(state.pages)}${state.scanPages > 0 ? ` · skany: ${state.scanPages}` : ''}`;
  const fragments =
    state.progress !== null && state.progress.total > 1
      ? ` — część ${state.progress.current} z ${state.progress.total}`
      : '';
  const timer = `${elapsed}\u00a0s`;

  const steps: { label: string; detail: string | null; status: StepStatus }[] = [
    {
      label: state.pages === null ? 'Odczyt tekstu z dokumentu' : 'Odczytano tekst',
      detail: reading ? timer : readDetail,
      status: reading ? 'active' : 'done',
    },
    {
      label: `Analiza AI${fragments}`,
      detail: reading ? null : timer,
      status: reading ? 'pending' : 'active',
    },
    { label: 'Sprawdzenie zgodności ze schematem', detail: null, status: 'pending' },
  ];

  return (
    <section className="panel dialog dialog--delayed">
      <div className="bar" role="progressbar" aria-label="Postęp analizy">
        <div className="bar__fill" />
      </div>
      <FileRow
        name={state.fileName}
        size={formatBytes(state.fileSize)}
        action={
          <button type="button" className="btn btn--secondary btn--sm" onClick={onCancel}>
            Anuluj
          </button>
        }
      />
      <div className="dialog__body">
        <h1 ref={headingRef} tabIndex={-1} className="h2">
          Analizujemy dokument…
        </h1>
        <ol className="steps">
          {steps.map((step, index) => (
            // Klucz = pozycja kroku: zmiana etykiety („część 1 z 3" → „2 z 3") nie montuje go od nowa.
            <li key={index} className={`steps__item steps__item--${step.status}`}>
              <StepIcon status={step.status} />
              <span>{step.label}</span>
              {step.detail !== null && (
                // Licznik zmienia się co sekundę — czytniki ekranu go pomijają.
                <span className="steps__detail" aria-hidden={step.detail === timer}>
                  {step.detail}
                </span>
              )}
            </li>
          ))}
        </ol>
        {/* Osobny region ogłasza tylko zmianę kroku, nie każdą sekundę. */}
        <p className="visually-hidden" aria-live="polite">
          {steps.find((step) => step.status === 'active')?.label}
        </p>
        <p className="label">
          Zwykle trwa to 10–20 sekund. Do modelu trafia tylko treść dokumentu: tekst i obrazy
          zeskanowanych stron.
        </p>
      </div>
    </section>
  );
}
