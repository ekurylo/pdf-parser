/** Wymóg briefu: jasna informacja, że plik trafia do API AI. */
export function PrivacyNotice() {
  return (
    <p className="note note--warning">
      <strong>Treść pliku trafia do API AI.</strong> Tekst dokumentu i obrazy zeskanowanych stron
      wysyłamy do zewnętrznego modelu językowego wyłącznie w celu analizy. Nasz serwer niczego nie
      zapisuje, ale dostawca darmowego modelu może używać przesłanych danych do ulepszania usług.
      Nie wgrywaj dokumentów poufnych.
    </p>
  );
}
