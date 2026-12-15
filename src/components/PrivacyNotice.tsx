/** Wymóg briefu: jasna informacja, że plik trafia do API AI. */
export function PrivacyNotice() {
  return (
    <div className="notice notice--warning">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="8.2" stroke="#fb923c" strokeWidth="1.6" />
        <path d="M10 9v5" stroke="#fb923c" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="10" cy="6.3" r="1.1" fill="#fb923c" />
      </svg>
      <p>
        <strong>Treść pliku trafia do API AI.</strong> Tekst dokumentu (oraz obrazy zeskanowanych
        stron) wysyłamy do zewnętrznego modelu językowego wyłącznie w celu analizy. Nasz serwer
        niczego nie zapisuje, ale dostawca darmowego modelu może wykorzystywać przesłane dane do
        ulepszania swoich usług. Nie wgrywaj dokumentów poufnych.
      </p>
    </div>
  );
}
