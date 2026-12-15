# 02 · Specyfikacja

## Architektura

```
Przeglądarka (GitHub Pages)                 Cloudflare Worker                 Dostawca AI
┌───────────────────────────┐   POST /analyze   ┌───────────────────────┐      ┌──────────────┐
│ React SPA                 │ ───────────────▶ │ CORS · limity · Zod   │ ───▶ │ Gemini       │
│ pdf.js: tekst + skany     │   tekst + JPEG    │ prompt · 1 retry      │      │ (główny)     │
│ Zod: walidacja odpowiedzi │ ◀─────────────── │ klucz w sekrecie      │ ───▶ │ Workers AI   │
│ localStorage: historia    │   wynik JSON      └───────────────────────┘      │ (zapasowy)   │
└───────────────────────────┘                                                  └──────────────┘
```

Najważniejsze decyzje:

1. **Plik PDF nie opuszcza przeglądarki.** Do backendu trafia tylko wyodrębniony tekst i obrazy
   zeskanowanych stron. Mniejsze żądania, prostszy backend, mniej danych u dostawcy.
2. **Jeden schemat Zod** (`src/lib/schema.ts`) importują frontend i Worker.
3. **Model nie wypełnia `fileName` ani `pages`** — zna je kod, więc model nie ma czego zgadywać.
4. **Ponowienia:** błędna odpowiedź modelu → 1 ponowienie z podpowiedzią (brief). Przejściowa awaria
   Gemini (503, sieć) → do 3 ponowień z przerwami 1 / 2,5 / 4 s, potem kolejni dostawcy z listy po jednej próbie:
   zapasowy model Gemini (`GEMINI_BACKUP_MODEL`, osobna pula mocy, czyta skany), na końcu Workers AI;
   429 lub limit czasu → od razu następny dostawca. Na produkcji Gemini zwracał 503 w ok. połowie żądań, a model zapasowy nie zdążał
   przeanalizować całej umowy.
5. **Bez routera** — jeden widok sterowany maszyną stanów.

## Wymagania funkcjonalne

| ID   | Wymaganie         | Kryteria akceptacji                                                                                                                  | Gdzie w kodzie                                   |
| ---- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| F-01 | Wgrywanie PDF     | Drag & drop i wybór pliku; odrzucenie nie-PDF (rozszerzenie/MIME **i** sygnatura `%PDF-`), pustego pliku, pliku > 10 MB              | `components/Dropzone.tsx`, `lib/validateFile.ts` |
| F-02 | Odczyt tekstu     | Tekst strona po stronie z polskimi znakami; PDF z hasłem i uszkodzony → czytelny błąd                                                | `lib/pdf.ts`                                     |
| F-03 | Podsumowanie      | 3–5 zdań w języku dokumentu, tylko fakty z dokumentu                                                                                 | `worker/src/prompt.ts`                           |
| F-04 | Dane strukturalne | Wynik zgodny ze schematem; walidacja w Workerze i ponownie we frontendzie **przed wyświetleniem**                                    | `lib/schema.ts`, `api/client.ts`                 |
| F-05 | Widok i eksport   | Czytelne sekcje, podgląd JSON, „Kopiuj JSON", pobranie `<nazwa>.insight.json`                                                        | `components/ResultView.tsx`, `lib/download.ts`   |
| F-06 | Stany interfejsu  | Pusty, ładowanie (z krokami i licznikiem czasu), błąd z „Spróbuj ponownie" (bez ponownego czytania pliku), pusta historia            | `lib/useAnalysis.ts`, `components/*Panel.tsx`    |
| F-07 | Publiczne demo    | `https://<user>.github.io/<repo>/`, deploy przez Actions                                                                             | `.github/workflows/deploy.yml`                   |
| F-08 | Długie dokumenty  | > 40 tys. znaków: podział na granicach stron (maks. 6 fragmentów), analiza fragmentów, osobne żądanie łączące; informacja o obcięciu | `lib/text.ts`, `api/analyzeDocument.ts`          |
| F-09 | Historia analiz   | 10 ostatnich wyników w `localStorage`, walidowanych przy odczycie; możliwość wyczyszczenia                                           | `lib/history.ts`, `components/HistoryList.tsx`   |
| F-10 | OCR               | Strona z < 20 znakami tekstu = skan; maks. 3 strony jako JPEG do modelu; numery stron w `meta.ocrPages`                              | `lib/pdf.ts`, `worker/src/providers.ts`          |

## Kontrakt API

`POST {VITE_API_URL}/analyze` — `Content-Type: application/json`, wymagany nagłówek `Origin` z listy dozwolonych.

```jsonc
// tryb 1: cały dokument
{ "mode": "document", "fileName": "umowa.pdf", "pages": 12, "text": "…", "images": [{ "page": 11, "data": "<base64 JPEG>" }] }
// tryb 2: fragment długiego dokumentu
{ "mode": "chunk", "fileName": "…", "pages": 80, "text": "…", "images": [], "part": 1, "parts": 3 }
// tryb 3: połączenie wyników fragmentów
{ "mode": "merge", "fileName": "…", "pages": 80, "partials": [ /* wyniki fragmentów */ ] }
```

Odpowiedź `200`: `{ "result": <wynik zgodny ze schematem> }`.
Błąd: `{ "error": { "code": "…", "message": "…po polsku…", "details": "…" | null } }`.

| Kod                    | HTTP | Kiedy                                                      |
| ---------------------- | ---- | ---------------------------------------------------------- |
| `FORBIDDEN_ORIGIN`     | 403  | Brak nagłówka `Origin` lub origin spoza listy              |
| `INVALID_REQUEST`      | 400  | Ciało żądania niezgodne ze schematem (nadmiarowe pola też) |
| `PAYLOAD_TOO_LARGE`    | 413  | Ciało > 3,5 MB                                             |
| `RATE_LIMITED`         | 429  | > 8 żądań/min z jednego IP lub > 12 żądań/min łącznie      |
| `DAILY_LIMIT`          | 429  | > 200 żądań dziennie (UTC) dla całego demo                 |
| `INVALID_AI_RESPONSE`  | 502  | Dwie kolejne odpowiedzi modelu nie przeszły walidacji      |
| `AI_UNAVAILABLE`       | 503  | Żaden dostawca nie odpowiedział                            |
| `SERVER_MISCONFIGURED` | 500  | Brak klucza i brak zapasowego dostawcy                     |
| `INTERNAL_ERROR`       | 500  | Nieoczekiwany wyjątek (bez szczegółów w odpowiedzi)        |

## Schemat wyniku

Zgodny z sekcją 04 briefu (żadne pole nie zostało usunięte). Dodane pole `meta`:

```jsonc
"meta": {
  "analyzedAt": "2026-12-15T14:00:00.000Z",
  "model": "gemini-3.5-flash-lite",
  "ocrPages": [11],          // strony odczytane z obrazu
  "truncated": false,        // true, gdy dokument przekroczył limit fragmentów
  "warnings": ["…"]          // np. wykryta próba prompt injection
}
```

Reguły walidacji: `language` = 2 małe litery; `type` ∈ {faktura, umowa, oferta, raport, inne};
`title`, `date` mogą być `null`; daty to realne daty `RRRR-MM-DD`; `currency` = 3 wielkie litery;
`value` to liczba; `keyPoints` 3–7 pozycji; teksty niepuste.

## Obsługa błędnej odpowiedzi AI

```
próba 1 (główny dostawca)
 ├─ OK → wynik
 ├─ awaria transportu → próba 2 u dostawcy zapasowego
 └─ zły JSON / zły schemat → próba 2 z opisem błędu walidacji
próba 2
 ├─ OK → wynik
 └─ błąd → INVALID_AI_RESPONSE lub AI_UNAVAILABLE → UI: komunikat + „Spróbuj ponownie"
```

## Bezpieczeństwo

| Zagrożenie                   | Zabezpieczenie                                                                                                                                                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wyciek klucza API            | Klucz wyłącznie jako sekret Workera; nagłówek `x-goog-api-key` (nie URL); test sprawdza, że nie ma go w odpowiedzi; `.env` i `.dev.vars` w `.gitignore`                                                                |
| Użycie API z obcej strony    | CORS z listą originów (nigdy `*`), odrzucanie żądań bez `Origin`                                                                                                                                                       |
| Nadużycie darmowych limitów  | Licznik w Durable Object: 8 żądań/min/IP, 12/min łącznie, 200/dzień, brak ponowienia po 429 od dostawcy, limit rozmiaru ciała, limit długości tekstu, liczby fragmentów i obrazów; maks. 2 wywołania modelu na żądanie |
| Prompt injection             | Treść jako dane w znacznikach z losowym identyfikatorem; reguły w prompcie systemowym; structured output; heurystyka i flaga modelu → ostrzeżenie; walidacja Zod ogranicza kształt wyniku                              |
| XSS z treści PDF             | React renderuje tekst jako tekst; brak `dangerouslySetInnerHTML`; JSON w `<pre>` jako tekst                                                                                                                            |
| Zmanipulowany `localStorage` | Historia walidowana tym samym schematem co odpowiedź API                                                                                                                                                               |
| Prywatność                   | Informacja przed wgraniem pliku; backend niczego nie zapisuje i nie loguje treści; historia tylko lokalnie                                                                                                             |

## UX i dostępność

- Projekt: `docs/04-design.md`. Responsywność od 360 px (test automatyczny: brak poziomego przewijania).
- Klawiatura: prawdziwe `<button>`/`<a>`, widoczny fokus, link „Przejdź do treści", fokus przenoszony
  na nagłówek po zmianie stanu, cele dotykowe ≥ 44 px.
- Czytniki ekranu: `role="alert"` dla błędów, `aria-live` dla postępu, `aria-pressed` w przełączniku widoku.
- Kontrast tekstu ≥ 4.5:1; `prefers-reduced-motion` spowalnia animacje.
- Wszystkie komunikaty po polsku.
