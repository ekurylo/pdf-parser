export type AppErrorCode =
  | 'NOT_PDF'
  | 'FILE_TOO_LARGE'
  | 'FILE_EMPTY'
  | 'PDF_UNREADABLE'
  | 'PDF_PASSWORD'
  | 'NO_TEXT'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'RATE_LIMITED'
  | 'DAILY_LIMIT'
  | 'AI_UNAVAILABLE'
  | 'INVALID_AI_RESPONSE'
  | 'INVALID_REQUEST'
  | 'CONFIG'
  | 'UNKNOWN';

interface ErrorInfo {
  title: string;
  message: string;
  retryable: boolean;
}

const INFO: Record<AppErrorCode, ErrorInfo> = {
  NOT_PDF: {
    title: 'To nie jest plik PDF',
    message: 'Wybierz plik w formacie PDF. Inne formaty nie są obsługiwane.',
    retryable: false,
  },
  FILE_TOO_LARGE: {
    title: 'Plik jest za duży',
    message: 'Maksymalny rozmiar pliku to 10 MB. Wybierz mniejszy dokument.',
    retryable: false,
  },
  FILE_EMPTY: {
    title: 'Plik jest pusty',
    message: 'Wybrany plik nie zawiera żadnych danych.',
    retryable: false,
  },
  PDF_UNREADABLE: {
    title: 'Nie udało się odczytać pliku',
    message: 'Plik jest uszkodzony albo nie jest prawidłowym dokumentem PDF.',
    retryable: false,
  },
  PDF_PASSWORD: {
    title: 'Plik jest zabezpieczony hasłem',
    message: 'Zdejmij hasło z dokumentu i wgraj go ponownie.',
    retryable: false,
  },
  NO_TEXT: {
    title: 'W dokumencie nie ma treści do analizy',
    message: 'Nie znaleźliśmy w pliku ani tekstu, ani zeskanowanych stron.',
    retryable: false,
  },
  NETWORK: {
    title: 'Brak połączenia z serwerem',
    message: 'Sprawdź połączenie z internetem i spróbuj ponownie.',
    retryable: true,
  },
  TIMEOUT: {
    title: 'Analiza trwa zbyt długo',
    message: 'Serwer nie odpowiedział na czas. Spróbuj ponownie za chwilę.',
    retryable: true,
  },
  RATE_LIMITED: {
    title: 'Zbyt wiele analiz naraz',
    message: 'Osiągnięto limit żądań. Odczekaj minutę i spróbuj ponownie.',
    retryable: true,
  },
  DAILY_LIMIT: {
    title: 'Dzienny limit demo wyczerpany',
    message:
      'Demo działa na darmowym planie dostawcy AI i dzisiejsza pula analiz się skończyła. Spróbuj ponownie jutro.',
    retryable: false,
  },
  AI_UNAVAILABLE: {
    title: 'Usługa AI jest chwilowo niedostępna',
    message: 'Twój plik jest nadal wczytany — spróbuj ponownie za chwilę.',
    retryable: true,
  },
  INVALID_AI_RESPONSE: {
    title: 'Nie udało się przeanalizować dokumentu',
    message:
      'Model dwukrotnie zwrócił odpowiedź niezgodną ze schematem danych, więc jej nie pokazujemy. Twój plik jest nadal wczytany — możesz spróbować ponownie.',
    retryable: true,
  },
  INVALID_REQUEST: {
    title: 'Serwer odrzucił dokument',
    message: 'Dokument ma nietypową strukturę i nie mógł zostać przyjęty do analizy.',
    retryable: false,
  },
  CONFIG: {
    title: 'Aplikacja nie jest skonfigurowana',
    message:
      'Brakuje adresu backendu (VITE_API_URL) albo backend nie akceptuje tej domeny. Zobacz README.',
    retryable: false,
  },
  UNKNOWN: {
    title: 'Coś poszło nie tak',
    message: 'Wystąpił nieoczekiwany błąd. Spróbuj ponownie.',
    retryable: true,
  },
};

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly title: string;
  readonly retryable: boolean;
  readonly details: string | undefined;

  constructor(code: AppErrorCode, details?: string) {
    super(INFO[code].message);
    this.code = code;
    this.title = INFO[code].title;
    this.retryable = INFO[code].retryable;
    this.details = details;
  }
}

export function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : new AppError('UNKNOWN');
}
