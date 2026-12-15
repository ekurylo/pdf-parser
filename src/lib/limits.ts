/** Limity współdzielone przez frontend i backend — jedno źródło prawdy. */

/** F-01: maksymalny rozmiar wgrywanego pliku PDF. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Najdłuższy tekst przyjmowany w jednym żądaniu do backendu (znaki). */
export const MAX_TEXT_CHARS = 60_000;

/** F-08: dłuższe dokumenty dzielimy na fragmenty tej wielkości (znaki). */
export const CHUNK_CHARS = 40_000;

/** F-08: górny limit fragmentów — chroni darmowe limity API. */
export const MAX_CHUNKS = 6;

/** F-10: ile zeskanowanych stron wysyłamy do modelu jako obrazy. */
export const MAX_SCAN_PAGES = 3;

/** F-10: maksymalna długość jednego obrazu strony zakodowanego w base64 (znaki). */
export const MAX_IMAGE_BASE64_CHARS = 900_000;

/** Maksymalny rozmiar ciała żądania przyjmowany przez backend (bajty). */
export const MAX_BODY_BYTES = 3_500_000;

/** Strona z mniejszą liczbą znaków tekstu jest traktowana jako skan. */
export const SCAN_TEXT_THRESHOLD = 20;

/** F-09: ile ostatnich analiz przechowujemy w przeglądarce. */
export const HISTORY_LIMIT = 10;
