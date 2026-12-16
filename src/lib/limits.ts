export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const MAX_TEXT_CHARS = 60_000;

export const CHUNK_CHARS = 40_000;

export const MAX_CHUNKS = 6;

export const MAX_SCAN_PAGES = 3;

export const MAX_IMAGE_BASE64_CHARS = 900_000;

export const MAX_BODY_BYTES = 3_500_000;

// Tyle linii z góry i z dołu strony sprawdzamy jako możliwy nagłówek lub stopkę.
export const HEADER_FOOTER_LINES = 2;

// Strona z mniejszą liczbą znaków tekstu jest traktowana jako skan.
export const SCAN_TEXT_THRESHOLD = 20;

export const HISTORY_LIMIT = 10;

// Gemini z całą umową i skanem odpowiada w 8–20 s; 13 s okazało się za mało na produkcji.
export const PRIMARY_TIMEOUT_MS = 25_000;

export const FALLBACK_TIMEOUT_MS = 30_000;

// Gemini na darmowym planie często odpowiada 503 (przeciążenie); krótkie ponowienia zwykle pomagają.
export const PRIMARY_RETRY_DELAYS_MS = [1000, 2500, 4000] as const;

// Cała analiza w Workerze kończy się przed limitem czasu przeglądarki.
export const ANALYZE_BUDGET_MS = 55_000;

// Najgorszy przypadek: Gemini 25 s + model zapasowy 25 s i zapas na sieć.
export const CLIENT_TIMEOUT_MS = 60_000;

export const FALLBACK_MAX_TEXT_CHARS = 50_000;

export const SAMPLE_TIMEOUT_MS = 15_000;

export const MAX_OUTPUT_TOKENS = 8192;

export const RATE_LIMIT_WINDOW_MS = 60_000;

// Długi dokument to do 7 żądań (6 fragmentów + łączenie).
export const RATE_LIMIT_PER_IP = 8;

export const RATE_LIMIT_GLOBAL = 12;

// Poniżej dziennego limitu darmowego planu Gemini, żeby demo przetrwało 14 dni.
export const DAILY_REQUEST_LIMIT = 200;
