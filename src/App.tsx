import { useCallback, useEffect, useRef, useState } from 'react';
import { Dropzone } from './components/Dropzone';
import { ErrorPanel } from './components/ErrorPanel';
import { Header } from './components/Header';
import { HistoryList } from './components/HistoryList';
import { PrivacyNotice } from './components/PrivacyNotice';
import { ProgressPanel } from './components/ProgressPanel';
import { ResultView } from './components/ResultView';
import { SamplePreview } from './components/SamplePreview';
import { addToHistory, clearHistory, loadHistory } from './lib/history';
import { SAMPLE_TIMEOUT_MS } from './lib/limits';
import type { AnalysisResult } from './lib/schema';
import { type AnalysisState, useAnalysis } from './lib/useAnalysis';

const SAMPLE_FILE_NAME = 'przykladowa-oferta.pdf';

export function App() {
  const [history, setHistory] = useState(loadHistory);
  const [sampleError, setSampleError] = useState(false);
  const [samplePending, setSamplePending] = useState(false);
  const sampleAbortRef = useRef<AbortController | null>(null);
  const heroRef = useRef<HTMLHeadingElement>(null);
  const previousStatus = useRef<AnalysisState['status']>('idle');

  const handleDone = useCallback((result: AnalysisResult) => {
    setHistory(addToHistory(result));
  }, []);
  const { state, start, retry, cancel, show, canRetry } = useAnalysis(handleDone);

  // Powrót do ekranu startowego (Anuluj, Nowa analiza, Wybierz inny plik) usuwa przycisk,
  // który miał fokus — przenosimy go na nagłówek, żeby nie spadł na <body>.
  useEffect(() => {
    if (state.status === 'idle' && previousStatus.current !== 'idle') heroRef.current?.focus();
    previousStatus.current = state.status;
  }, [state.status]);

  useEffect(() => {
    // Upuszczony poza strefą plik przeglądarka otworzyłaby w karcie, gubiąc stan aplikacji.
    const block = (event: DragEvent) => {
      event.preventDefault();
      const inDropzone = event.target instanceof Element && event.target.closest('.dropzone');
      if (event.dataTransfer && !inDropzone) event.dataTransfer.dropEffect = 'none';
    };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
      sampleAbortRef.current?.abort();
    };
  }, []);

  /** Każda inna akcja unieważnia trwające pobieranie przykładu i stary komunikat o nim. */
  function dropSample() {
    sampleAbortRef.current?.abort();
    sampleAbortRef.current = null;
    setSamplePending(false);
    setSampleError(false);
  }

  function startFile(file: File) {
    dropSample();
    start(file);
  }

  function openFromHistory(result: AnalysisResult) {
    dropSample();
    show(result);
  }

  function reset() {
    dropSample();
    cancel();
  }

  async function startSample() {
    if (samplePending) return;
    dropSample();
    const controller = new AbortController();
    sampleAbortRef.current = controller;
    setSamplePending(true);
    try {
      // BASE_URL uwzględnia podkatalog GitHub Pages (/<repo>/).
      const response = await fetch(`${import.meta.env.BASE_URL}sample/${SAMPLE_FILE_NAME}`, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(SAMPLE_TIMEOUT_MS)]),
      });
      if (!response.ok) throw new Error('sample');
      const blob = await response.blob();
      // Użytkownik w międzyczasie wybrał własny plik albo otworzył wynik z historii.
      controller.signal.throwIfAborted();
      start(new File([blob], SAMPLE_FILE_NAME, { type: 'application/pdf' }));
    } catch {
      if (!controller.signal.aborted) setSampleError(true);
    } finally {
      if (sampleAbortRef.current === controller) {
        sampleAbortRef.current = null;
        setSamplePending(false);
      }
    }
  }

  return (
    <>
      <a className="skip-link" href="#tresc">
        Przejdź do treści
      </a>
      <Header showNewAnalysis={state.status !== 'idle'} onNewAnalysis={reset} />
      <main id="tresc" className={`wrap main main--${state.status}`}>
        {state.status === 'idle' && (
          <>
            <div className="hero">
              <h1 ref={heroRef} tabIndex={-1} className="h1">
                Zamień PDF w{'\u00a0'}podsumowanie i{'\u00a0'}dane JSON
              </h1>
              <p className="lead">
                Wgraj umowę, fakturę, ofertę lub raport. Po kilkunastu sekundach dostaniesz
                streszczenie i dane zgodne ze schematem, gotowe do pobrania jako plik .json.
              </p>
            </div>
            <div className="start">
              <Dropzone
                onFile={startFile}
                onSample={() => void startSample()}
                samplePending={samplePending}
              />
              <SamplePreview />
            </div>
            {sampleError && (
              <p className="inline-error" role="alert">
                Nie udało się pobrać przykładowego pliku. Wgraj własny dokument PDF.
              </p>
            )}
            <PrivacyNotice />
            <HistoryList
              entries={history}
              onOpen={openFromHistory}
              onClear={() => {
                setHistory(clearHistory());
              }}
            />
          </>
        )}
        {state.status === 'working' && <ProgressPanel state={state} onCancel={reset} />}
        {state.status === 'error' && (
          <ErrorPanel
            error={state.error}
            fileName={state.fileName}
            canRetry={canRetry}
            onRetry={retry}
            onReset={reset}
          />
        )}
        {state.status === 'done' && <ResultView result={state.result} />}
      </main>
      {/* Na telefonie wynik ma przyklejony pasek akcji — stopka rezerwuje pod nim miejsce. */}
      <footer className={state.status === 'done' ? 'wrap footer footer--above-bar' : 'wrap footer'}>
        <p>
          PDF Insight, zadanie rekrutacyjne. Wyniki generuje model AI; zweryfikuj je przed użyciem.
        </p>
      </footer>
    </>
  );
}
