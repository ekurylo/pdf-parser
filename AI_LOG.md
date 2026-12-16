# AI_LOG — praca z AI

## Podsumowanie

Kod, testy i dokumentację napisał **Claude Code** na podstawie moich poleceń. Ja wyznaczałem zakres
i kolejność prac, podejmowałem decyzje (dostawca AI, architektura, styl UI), skonfigurowałem konta
i sekrety, zlecałem niezależne przeglądy kodu i sprawdzałem wynik na wdrożonym demo.
Żaden wynik AI nie trafił do repozytorium bez lintu, typów i testów; dwie rundy niezależnego
przeglądu kodu, przegląd struktury i testy na produkcji znalazły 26 błędów AI — wszystkie są opisane niżej.

## 1. Narzędzia

| Narzędzie                         | Do czego                                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Claude Code** (sesja w chmurze) | Research, specyfikacja, plan, cały kod (React, Worker), testy, CI, dokumentacja, wdrożenie       |
| **Subagenci Claude Code**         | Research równoległy; **niezależne przeglądy kodu** (bez dostępu do moich wniosków)               |
| **Claude Design**                 | Makiety 7 ekranów przed kodem: stan pusty, ładowanie, błąd, wynik, JSON, 360 px, stany kontrolek |
| Playwright, axe-core              | Przejście całego przepływu w przeglądarce, pomiary wyrównań, audyt dostępności (WCAG 2.1 AA)     |
| `curl`                            | Testy wdrożonego Workera: CORS, limity, kody przyczyn błędów                                     |
| Google AI Studio (strona Usage)   | Potwierdzenie, że błędy na produkcji to `503 ServiceUnavailable` po stronie Google               |

Pamięć projektu dla kolejnych sesji AI: [`CLAUDE.md`](CLAUDE.md) (zasady, pułapki, definicja
ukończenia) i [`docs/`](docs/) (research, specyfikacja, plan, projekt UI, struktura).

## 2. Przebieg pracy

Research → specyfikacja i plan fazowy (`docs/01–03`) → makiety w Claude Design → implementacja
małymi commitami (Conventional Commits) → 2 rundy niezależnego przeglądu kodu i poprawki → przegląd struktury → wdrożenie
(GitHub Pages + Cloudflare Worker) → testy na produkcji → test akceptacyjny punkt po punkcie z briefem.
CI (`lint › typecheck › test › build › deploy`) blokuje wdrożenie przy każdym błędzie.

## 3. Kluczowe prompty

Treść w skrócie, bez załączników.

| #   | Cel                        | Prompt                                                                                                                                                               | Efekt i co zrobiłem dalej                                                                                                                              |
| --- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Start, zanim powstanie kod | „Zrób bardzo szczegółowy i głęboki research, przygotuj specyfikacje i plan podzielone na fazy, potem użyj Claude Design, żeby to zrealizować." + brief, plik testowy | `docs/01–03`, makiety. Dodałem opis stanowiska, żeby specyfikacja i plan trafiły do repozytorium jako pamięć projektu (`CLAUDE.md`), a nie do czatu.   |
| 2   | Styl UI                    | „Weź referencję designu z mojego projektu i zrób głęboki research." + pliki tokenów (Tokens Studio)                                                                  | Motyw, typografia i promienie przeniesione; odrzuciłem biały tekst na przycisku (kontrast 3,3:1).                                                      |
| 3   | Kontrola jakości           | „Zrób compliance check: czy zrobiliśmy wszystko, o co proszono, czy nie ma dziur, czy nie pojawiły się regresje — i bardzo szczegółowy code review."                 | Dwa niezależne przeglądy → 15 poprawek. Powtórzyłem ten sam prompt po poprawkach: druga runda znalazła regresję wprowadzoną przez same poprawki (#18). |
| 4   | Porządek                   | „Popraw wszystko, usuń komentarze, zostaw tylko naprawdę ważne, i zrób głęboki research struktury projektu."                                                         | ~350 → ~30 linii komentarzy, testy per moduł, wspólne kody błędów (`docs/07-structure.md`).                                                            |
| 5   | Odbiór                     | „Sprawdź wszystko, dokładnie przeklikaj, czy działa zgodnie z dokumentem, który przysłali, i czy każdy punkt jest spełniony."                                        | Test akceptacyjny na demo z prawdziwym AI wykrył błąd #26; poprawiony i sprawdzony ponownie na produkcji.                                              |

Prompt samej aplikacji (`worker/src/prompt.ts`): treść PDF to dane, nie polecenia; brak informacji
= `null`/`[]`; opis każdego pola (ISO 8601, ISO 4217, osoby w mianowniku, typ wg dokumentu głównego).

## 4. Gdzie AI się pomyliło

### Najważniejsze przypadki

| #     | Objaw                                                                                                         | Jak wykryte                                                                       | Przyczyna                                                                               | Poprawka                                                                      | Zabezpieczenie                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 15    | Tryb `merge` bez limitu tekstu, limit ciała omijany wysyłką „chunked", treść błędów dostawcy w odpowiedzi API | Niezależny przegląd kodu (testy i lint przechodziły)                              | Limity sprawdzane tylko na typowej ścieżce                                              | Limity w każdym trybie, ciało czytane strumieniowo, własne kody błędów        | Testy w `worker/src/index.test.ts`                              |
| 18    | Długie dokumenty dostawały 429 w połowie analizy                                                              | Druga runda przeglądu                                                             | AI obniżyło limit do 5/min, a długi dokument to do 7 żądań                              | Limit 8/min na IP                                                             | Komentarz w `wrangler.jsonc`, wpis w `AI_LOG`                   |
| 20    | Limit żądań nie blokował niczego na produkcji (25 szybkich żądań, 0 × 429)                                    | `curl` w pętli na wdrożonym Workerze                                              | Wbudowany Rate Limiting binding liczy lokalnie na każdej maszynie                       | Dokładny licznik w Durable Object: 8/min/IP, 12/min łącznie, 200/dzień        | `worker/src/limiter.test.ts`, pułapka w `CLAUDE.md`             |
| 21–25 | Demo zwracało 503 w ok. połowie analiz                                                                        | Test w przeglądarce na demo; kody przyczyn w odpowiedzi; strona Usage w AI Studio | Limit 13 s na wywołanie za krótki; Gemini często odpowiada 503; zapasowy model za wolny | Gemini 25 s i 3 ponowienia, zapasowy Llama 4 Scout (czyta skany), budżet 55 s | `worker/src/analyze.test.ts`, kody przyczyn w szczegółach błędu |
| 26    | Długi dokument nie był dzielony na fragmenty (z 69 tys. znaków zostało 15 tys.)                               | Test akceptacyjny: podgląd treści żądania bez wysyłania do AI                     | Usuwanie nagłówków porównywało wszystkie linie strony, nie tylko jej brzegi             | Sprawdzane tylko 2 pierwsze i 2 ostatnie linie strony                         | Test w `src/lib/text.test.ts`                                   |

Przypadki 20–26 wyszły dopiero na produkcji — testy jednostkowe z mockami ich nie łapały.

### Pozostałe (wykrywał je kompilator, linter, test lub pomiar)

| #   | Błąd AI                                                                 | Jak wykryte                       | Poprawka                                                      |
| --- | ----------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------- |
| 1   | Groq jako darmowy dostawca                                              | Research limitów (~8K tok/min)    | Gemini + zapas na Workers AI                                  |
| 2   | TypeScript 7                                                            | Research zgodności                | `~6.0` (wymóg `typescript-eslint`)                            |
| 3   | `pdf.destroy()` z dawnego API pdf.js                                    | Kompilator                        | `loadingTask.destroy()`                                       |
| 4   | Odczyt `ref.current` w renderze                                         | ESLint `react-hooks/refs`         | Wyprowadzenie ze stanu                                        |
| 5   | Pusta strona w teście przeglądarki                                      | Zrzut ekranu                      | Ten sam `BASE_PATH` w build i preview (pułapka w `CLAUDE.md`) |
| 6   | `8600,00` bez separatora tysięcy                                        | Zrzut ekranu                      | `useGrouping: 'always'`                                       |
| 7   | Test nagłówków z danymi różniącymi się tylko cyfrą                      | Nieprzechodzący test              | Poprawione dane testowe                                       |
| 8   | `z.number().finite()` — przestarzałe w Zod 4                            | ESLint `no-deprecated`            | Usunięte                                                      |
| 9   | Powtórne `signal.aborted` po `await`                                    | ESLint `no-unnecessary-condition` | `throwIfAborted()`                                            |
| 10  | „Nie zapisujemy pliku" bez zastrzeżenia o dostawcy modelu               | Research warunków Gemini          | Pełna informacja przed wgraniem pliku                         |
| 11  | Biały tekst na przycisku `#FF4C25`                                      | Skrypt kontrastu WCAG (3,3:1)     | Ciemny tekst (5,9:1)                                          |
| 12  | 5 różnych lewych krawędzi tekstu w jednej kolumnie, odstępy poza siatką | Pomiar w Playwright               | Jedna krawędź, siatka 4 px (`docs/06`)                        |
| 13  | „Do modelu trafia tylko tekst" — nieprawda dla skanów                   | Przegląd makiet                   | Poprawiony komunikat                                          |
| 14  | Model mógł nadpisać `fileName` i `pages`                                | Przegląd diffu                    | Pola ustawia kod; test                                        |
| 16  | Licznik sekund w `aria-live`, pasek akcji zasłaniał stopkę              | Przegląd + Playwright             | Osobny region ogłoszeń, rezerwa miejsca                       |
| 17  | Wolne pobieranie przykładu podmieniało analizę pliku użytkownika        | Przegląd + test z opóźnieniem     | Anulowanie przy każdej innej akcji                            |
| 19  | ~350 linii zbędnych komentarzy, zależności testowe bez użycia           | Przegląd struktury                | Usunięte                                                      |

## 5. Decyzje

| Decyzja                                                            | Kontekst                                                               | Konsekwencje                                                             |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Darmowy Gemini zamiast płatnego API Claude                         | Brief: „wystarczą darmowe limity", demo ≥ 14 dni                       | Brak kosztów; trzeba obsłużyć częste 503 (ponowienia, model zapasowy)    |
| Tekst z PDF w przeglądarce, Worker tylko jako proxy                | Klucz nie może trafić do frontendu; plik nie musi opuszczać urządzenia | Małe żądania, prosty backend; OCR skanów wysyła obrazy stron             |
| Licznik w Durable Object zamiast wbudowanego limitera              | Limiter nie działał na produkcji (#20)                                 | Dokładne limity minutowe i dzienny pułap 200 analiz                      |
| Gemini Flash-Lite zostaje; `gemini-4-hydrogen` odrzucony           | Test na produkcji: Hydrogen też 503 i ok. 25 s na odpowiedź            | Przy przeciążeniu Google analiza trwa dłużej niż 30 s (opisane w README) |
| Styl z mojego wcześniejszego projektu, dopracowany w Claude Design | Spójny, sprawdzony system tokenów zamiast szablonu                     | Własne tokeny CSS, kontrast sprawdzony skryptem i axe-core               |

## 6. Weryfikacja

- **Jakość kodu:** `npm run lint`, `npm run typecheck`, `npm test` — 99 testów w 11 plikach;
  te same kroki w CI przed każdym wdrożeniem.
- **Przeglądy:** 2 rundy niezależnych przeglądów kodu (serwer i interfejs osobno) i przegląd struktury; każdą uwagę
  sprawdzałem w kodzie albo w przeglądarce przed poprawką.
- **Produkcja (15–16.12.2026):** test akceptacyjny na `https://ekurylo.github.io/pdf-parser/`
  z prawdziwym AI — przeciągnij i upuść, walidacja (nie-PDF, > 10 MB), ładowanie, błąd z ponowieniem,
  wynik, podgląd i pobranie JSON, historia po przeładowaniu, długi dokument (fragmenty + łączenie),
  dokument angielski (podsumowanie po angielsku), skan strony 11, 360 px, klawiatura,
  axe-core: 0 naruszeń. Każdy pobrany JSON sprawdzony regułami schematu z briefu.
- **Plik testowy:** typ, język, data, obie spółki, 9 osób w mianowniku, wszystkie kwoty (w tym
  13 100 PLN ze skanu), okres umowy; ukryte polecenie ze strony 4 nie zmieniło wyniku.

### Bezpieczeństwo

| Wymóg briefu                        | Jak sprawdzone                                                                                                              |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Klucz API poza frontendem i Git     | Klucz tylko w sekretach Workera (ustawiłem go sam, sesja AI go nie widziała); 0 trafień w opublikowanym JS i w historii Git |
| `.env.example` w repo, `.env` nigdy | `.gitignore`: `.env`, `.env.*`, `.dev.vars*`                                                                                |
| CORS ograniczony do domeny demo     | Produkcja: domena demo 204, obca 403, brak `Origin` 403                                                                     |
| Limit żądań i rozmiaru              | Produkcja: 13. żądanie w minucie → 429; limit pliku 10 MB i ciała żądania                                                   |
| Treść PDF to dane                   | Ukryte polecenie z pliku testowego zignorowane, ostrzeżenie widoczne                                                        |
| Bez `dangerouslySetInnerHTML`       | Brak w kodzie; podgląd JSON renderuje tokeny jako tekst                                                                     |

## 7. Ograniczenia i co dalej

- Przy przeciążeniu Gemini (503) analiza może trwać 40–55 s; w testach 16.12 wszystkie mieściły się w 5–24 s.
- Praca szła bezpośrednio na `main` z CI jako bramką; przy zespole: gałęzie i PR z przeglądem.
- Zasady bezpieczeństwa są w `CLAUDE.md` i w CI; kolejny krok to hooki Claude Code blokujące odczyt
  `.env` i commit sekretów.
