import { type ChangeEvent, type DragEvent, useEffect, useRef, useState } from 'react';
import { UploadIcon } from './icons';

interface DropzoneProps {
  onFile: (file: File) => void;
  onSample: () => void;
  /** Przykładowy plik jest właśnie pobierany — drugi klik nic nie robi. */
  samplePending: boolean;
}

/** F-01: wgrywanie przez drag & drop albo zwykły wybór pliku (działa też z klawiatury). */
export function Dropzone({ onFile, onSample, samplePending }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Plik upuszczony obok strefy przeglądarka otworzyłaby w karcie i stan aplikacji by przepadł.
  useEffect(() => {
    const block = (event: globalThis.DragEvent) => {
      event.preventDefault();
    };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
    };
  }, []);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file !== undefined) onFile(file);
    // Pozwala wybrać ten sam plik drugi raz.
    event.target.value = '';
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files[0];
    if (file !== undefined) onFile(file);
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setIsDragging(true);
  }

  return (
    <section
      aria-label="Wgrywanie pliku"
      className={isDragging ? 'dropzone dropzone--active' : 'dropzone'}
      onDragOver={handleDragOver}
      onDragLeave={() => {
        setIsDragging(false);
      }}
      onDrop={handleDrop}
    >
      <div className="dropzone__main">
        <div className="dropzone__lead">
          <span className="dropzone__icon">
            <UploadIcon />
          </span>
          <div>
            <h2 className="h2">
              {isDragging ? 'Upuść plik, aby rozpocząć analizę' : 'Przeciągnij plik PDF tutaj'}
            </h2>
            <p className="dropzone__subtitle">
              {isDragging
                ? 'Sprawdzimy typ i rozmiar, zanim cokolwiek wyślemy'
                : 'albo wybierz go z dysku'}
            </p>
          </div>
        </div>
        <div className="dropzone__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => inputRef.current?.click()}
          >
            Wybierz plik
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onSample}
            disabled={samplePending}
          >
            {samplePending ? 'Pobieranie przykładu…' : 'Użyj przykładowej oferty'}
          </button>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleChange}
      />
      <p className="dropzone__foot">
        <span>tylko PDF</span>
        <span>maks. 10{'\u00a0'}MB</span>
        <span>skany odczytuje model AI</span>
      </p>
    </section>
  );
}
