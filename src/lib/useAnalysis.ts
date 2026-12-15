import { useCallback, useEffect, useReducer, useRef } from 'react';
import { type AnalyzeProgress, analyzeDocument } from '../api/analyzeDocument';
import { AppError, toAppError } from './errors';
import type { ExtractedPdf } from './pdf';
import type { AnalysisResult } from './schema';
import { validatePdfFile } from './validateFile';

export type WorkStep = 'reading' | 'analyzing';

export type AnalysisState =
  | { status: 'idle' }
  | {
      status: 'working';
      fileName: string;
      fileSize: number;
      step: WorkStep;
      pages: number | null;
      scanPages: number;
      progress: AnalyzeProgress | null;
    }
  | { status: 'done'; result: AnalysisResult }
  | { status: 'error'; error: AppError; fileName: string | null };

type Action =
  | { type: 'started'; fileName: string; fileSize: number }
  | { type: 'textRead'; pages: number; scanPages: number }
  | { type: 'progress'; progress: AnalyzeProgress }
  | { type: 'done'; result: AnalysisResult }
  | { type: 'failed'; error: AppError }
  | { type: 'reset' };

function reducer(state: AnalysisState, action: Action): AnalysisState {
  switch (action.type) {
    case 'started':
      return {
        status: 'working',
        fileName: action.fileName,
        fileSize: action.fileSize,
        step: 'reading',
        pages: null,
        scanPages: 0,
        progress: null,
      };
    case 'textRead':
      if (state.status !== 'working') return state;
      return { ...state, step: 'analyzing', pages: action.pages, scanPages: action.scanPages };
    case 'progress':
      if (state.status !== 'working') return state;
      return { ...state, progress: action.progress };
    case 'done':
      return { status: 'done', result: action.result };
    case 'failed':
      return {
        status: 'error',
        error: action.error,
        fileName: state.status === 'working' ? state.fileName : null,
      };
    case 'reset':
      return { status: 'idle' };
  }
}

interface Job {
  file: File;
  /** Odczytany tekst zostaje w pamięci, żeby „Spróbuj ponownie" nie czytało pliku od nowa. */
  extracted: ExtractedPdf | null;
}

export interface UseAnalysis {
  state: AnalysisState;
  start: (file: File) => void;
  retry: () => void;
  cancel: () => void;
  show: (result: AnalysisResult) => void;
  canRetry: boolean;
}

/**
 * Maszyna stanów całego przepływu: pusty -> ładowanie -> wynik | błąd (F-06).
 * `onDone` wywołujemy tylko dla świeżej analizy (zapis do historii).
 */
export function useAnalysis(onDone: (result: AnalysisResult) => void): UseAnalysis {
  const [state, dispatch] = useReducer(reducer, { status: 'idle' });
  const jobRef = useRef<Job | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(
    async (job: Job) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      jobRef.current = job;
      dispatch({ type: 'started', fileName: job.file.name, fileSize: job.file.size });

      try {
        if (job.extracted === null) {
          await validatePdfFile(job.file);
          const { extractPdf } = await import('./pdf');
          job.extracted = await extractPdf(job.file, controller.signal);
        }
        // Po anulowaniu rzuca wyjątek, który niżej świadomie ignorujemy.
        controller.signal.throwIfAborted();
        dispatch({
          type: 'textRead',
          pages: job.extracted.pages,
          scanPages: job.extracted.scanPages.length,
        });

        const result = await analyzeDocument(job.extracted, controller.signal, (progress) => {
          dispatch({ type: 'progress', progress });
        });
        controller.signal.throwIfAborted();
        dispatch({ type: 'done', result });
        onDone(result);
      } catch (error) {
        // Anulowanie przez użytkownika nie jest błędem.
        if (controller.signal.aborted) return;
        dispatch({ type: 'failed', error: toAppError(error) });
      }
    },
    [onDone],
  );

  const start = useCallback(
    (file: File) => {
      void run({ file, extracted: null });
    },
    [run],
  );

  const retry = useCallback(() => {
    if (jobRef.current !== null) void run(jobRef.current);
  }, [run]);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    jobRef.current = null;
    dispatch({ type: 'reset' });
  }, []);

  const show = useCallback((result: AnalysisResult) => {
    abortRef.current?.abort();
    dispatch({ type: 'done', result });
  }, []);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  // Błąd zawsze dotyczy bieżącego zadania, więc o ponowieniu decyduje sam rodzaj błędu.
  const canRetry = state.status === 'error' && state.error.retryable;
  return { state, start, retry, cancel, show, canRetry };
}
