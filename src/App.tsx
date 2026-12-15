import { useCallback, useState } from 'react';
import { Dropzone } from './components/Dropzone';
import { ErrorPanel } from './components/ErrorPanel';
import { Header } from './components/Header';
import { HistoryList } from './components/HistoryList';
import { PrivacyNotice } from './components/PrivacyNotice';
import { ProgressPanel } from './components/ProgressPanel';
import { ResultView } from './components/ResultView';
import { StepsList } from './components/StepsList';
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
      <main id="tresc" className="main">
        {state.status === 'idle' && (
          <>
            <div className="hero">
              <h1 className="hero__title">Zamień PDF w podsumowanie i dane JSON</h1>
              <p className="hero__lead">
                Wgraj umowę, fakturę, ofertę lub raport. Po kilkunastu sekundach zobaczysz krótkie
                streszczenie oraz uporządkowane dane, które pobierzesz jako plik .json.
              </p>
            </div>
            <Dropzone onFile={start} onSample={() => void startSample()} />
            {sampleError && (
              <p className="inline-error" role="alert">
                Nie udało się pobrać przykładowego pliku. Wgraj własny dokument PDF.
              </p>
            )}
            <PrivacyNotice />
            <StepsList />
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
          <ErrorPanel error={state.error} canRetry={canRetry} onRetry={retry} onReset={cancel} />
        )}
        {state.status === 'done' && <ResultView result={state.result} />}
      </main>
      <footer className="footer">
        <p>
          PDF Insight — zadanie rekrutacyjne. Wyniki generuje model AI; zweryfikuj je przed użyciem.
        </p>
      </footer>
    </>
  );
}
