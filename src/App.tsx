import { useCallback, useState } from 'react';
import { Dropzone } from './components/Dropzone';
import { ErrorPanel } from './components/ErrorPanel';
import { Header } from './components/Header';
import { HistoryList } from './components/HistoryList';
import { PrivacyNotice } from './components/PrivacyNotice';
import { ProgressPanel } from './components/ProgressPanel';
import { ResultView } from './components/ResultView';
import { SamplePreview } from './components/SamplePreview';
import { addToHistory, clearHistory, loadHistory } from './lib/history';
import type { AnalysisResult } from './lib/schema';
import { useAnalysis } from './lib/useAnalysis';

const SAMPLE_FILE_NAME = 'przykladowa-oferta.pdf';

export function App() {
  const [history, setHistory] = useState(loadHistory);
  const [sampleError, setSampleError] = useState(false);

  const handleDone = useCallback((result: AnalysisResult) => {
    setHistory(addToHistory(result));
  }, []);
  const { state, start, retry, cancel, show, canRetry } = useAnalysis(handleDone);

  async function startSample() {
    setSampleError(false);
    try {
      // BASE_URL uwzględnia podkatalog GitHub Pages (/<repo>/).
      const response = await fetch(`${import.meta.env.BASE_URL}sample/${SAMPLE_FILE_NAME}`);
      if (!response.ok) throw new Error('sample');
      const blob = await response.blob();
      start(new File([blob], SAMPLE_FILE_NAME, { type: 'application/pdf' }));
    } catch {
      setSampleError(true);
    }
  }

  return (
    <>
      <a className="skip-link" href="#tresc">
        Przejdź do treści
      </a>
      <Header showNewAnalysis={state.status !== 'idle'} onNewAnalysis={cancel} />
      <main id="tresc" className={`wrap main main--${state.status}`}>
        {state.status === 'idle' && (
          <>
            <div className="hero">
              <h1 className="h1">
                Zamień PDF w{'\u00a0'}podsumowanie i{'\u00a0'}dane JSON
              </h1>
              <p className="lead">
                Wgraj umowę, fakturę, ofertę lub raport. Po kilkunastu sekundach dostaniesz
                streszczenie i dane zgodne ze schematem, gotowe do pobrania jako plik .json.
              </p>
            </div>
            <div className="start">
              <Dropzone onFile={start} onSample={() => void startSample()} />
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
              onOpen={show}
              onClear={() => {
                setHistory(clearHistory());
              }}
            />
          </>
        )}
        {state.status === 'working' && <ProgressPanel state={state} onCancel={cancel} />}
        {state.status === 'error' && (
          <ErrorPanel
            error={state.error}
            fileName={state.fileName}
            canRetry={canRetry}
            onRetry={retry}
            onReset={cancel}
          />
        )}
        {state.status === 'done' && <ResultView result={state.result} />}
      </main>
      <footer className="wrap footer">
        <p>
          PDF Insight, zadanie rekrutacyjne. Wyniki generuje model AI; zweryfikuj je przed użyciem.
        </p>
      </footer>
    </>
  );
}
