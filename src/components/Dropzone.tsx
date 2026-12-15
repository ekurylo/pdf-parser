import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';

interface DropzoneProps {
  onFile: (file: File) => void;
  onSample: () => void;
}

/** F-01: wgrywanie przez drag & drop albo zwykły wybór pliku (działa też z klawiatury). */
export function Dropzone({ onFile, onSample }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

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
      <svg aria-hidden="true" width="48" height="48" viewBox="0 0 48 48" fill="none">
        <rect width="48" height="48" rx="12" fill="#ff70511f" />
        <path
          d="M24 31V18m0 0l-5.5 5.5M24 18l5.5 5.5M15 33h18"
          stroke="#ff4c25"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div>
        <h2 className="dropzone__title">Przeciągnij plik PDF tutaj</h2>
        <p className="dropzone__subtitle">albo wybierz go z dysku</p>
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
      <div className="dropzone__actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => inputRef.current?.click()}
        >
          Wybierz plik
        </button>
        <button type="button" className="btn btn--secondary" onClick={onSample}>
          Użyj przykładowej oferty
        </button>
      </div>
      <p className="dropzone__hint">Tylko PDF · maks. 10 MB · skany odczytuje model AI</p>
    </section>
  );
}
