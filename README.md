# PDF Insight

Aplikacja webowa, która wczytuje plik PDF, tworzy krótkie podsumowanie i zamienia treść
w uporządkowane dane JSON.

- **Demo:** https://ekurylo.github.io/pdf-insight/ <!-- TODO: potwierdź adres po wdrożeniu -->
- **Dziennik pracy z AI:** [AI_LOG.md](AI_LOG.md)
- **Dokumentacja projektu:** [docs/](docs/)

![Widok wyniku analizy](docs/screenshot.png)

## Jak to działa

1. **Wgranie PDF** — drag & drop lub wybór pliku; tylko PDF, maks. 10 MB.
2. **Odczyt tekstu** — w przeglądarce (pdf.js). Sam plik PDF nie jest nigdzie wysyłany.
3. **Analiza AI** — tekst (i obrazy zeskanowanych stron) trafia przez backend do modelu językowego.
4. **Wynik** — podsumowanie, dane strukturalne, podgląd JSON i pobranie pliku `.json`.

## Architektura

```
React SPA (GitHub Pages) ──POST /analyze──▶ Cloudflare Worker ──▶ Gemini (główny)
  pdf.js · Zod · localStorage                CORS · limity · Zod     Workers AI (zapasowy)
                                             klucz API w sekrecie
```

| Warstwa  | Technologia                                     | Katalog                                |
| -------- | ----------------------------------------------- | -------------------------------------- |
| Frontend | React 19, Vite 8, TypeScript strict, zwykły CSS | `src/components`, `src/lib`, `src/api` |
| Backend  | Cloudflare Workers (TypeScript)                 | `worker/src`                           |
| Schemat  | Zod 4 — jeden plik dla frontu i backendu        | `src/lib/schema.ts`                    |
| Testy    | Vitest                                          | `*.test.ts`                            |
| CI/CD    | GitHub Actions: lint › test › build › deploy    | `.github/workflows`                    |

### Podjęte decyzje

| Decyzja                                         | Dlaczego                                                                                  |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Tekst wyciągamy w przeglądarce, nie na serwerze | Plik nie opuszcza urządzenia; małe żądania; backend pozostaje prostym proxy               |
| Jeden schemat Zod dla obu stron                 | Kontrakt nie może się rozjechać; walidacja w Workerze **i** przed wyświetleniem           |
| `fileName` i `pages` dopisuje kod, nie model    | Model nie zgaduje tego, czego nie widzi                                                   |
| Maks. 2 wywołania modelu na żądanie             | Wymóg „1 ponowna próba", przewidywalny czas (< 30 s) i zużycie darmowych limitów          |
| Gemini Flash-Lite + zapasowo Workers AI         | Cały dokument w jednym żądaniu, odczyt skanów, darmowy plan; zapas bez dodatkowego klucza |
| Skany czyta model, nie tesseract.js             | Lepsza jakość po polsku, brak ~6 MB do pobrania w przeglądarce                            |
| Brak routera                                    | Jeden widok = brak problemu 404 na GitHub Pages                                           |
| Zwykły CSS zamiast frameworka                   | Mniej zależności, każdą linijkę da się wyjaśnić                                           |

Szczegóły: [research](docs/01-research.md) · [specyfikacja](docs/02-spec.md) ·
[plan](docs/03-plan.md) · [projekt UI](docs/04-design.md) ·
[dopracowanie UI](docs/06-design-polish.md) · [struktura](docs/07-structure.md).

## Zakres

| ID   | Funkcja                                     | Status                                 |
| ---- | ------------------------------------------- | -------------------------------------- |
| F-01 | Wgrywanie PDF (drag & drop, walidacja)      | ✅                                     |
| F-02 | Odczyt tekstu                               | ✅                                     |
| F-03 | Podsumowanie 3–5 zdań                       | ✅                                     |
| F-04 | Dane strukturalne walidowane schematem      | ✅                                     |
| F-05 | Widok, podgląd JSON, eksport `.json`        | ✅                                     |
| F-06 | Stany: ładowanie, błąd z ponowieniem, pusty | ✅                                     |
| F-07 | Publiczne demo na GitHub Pages              | ⏳ po wdrożeniu (docs/05-wdrozenie.md) |
| F-08 | Długie dokumenty (fragmenty + łączenie)     | ✅                                     |
| F-09 | Historia analiz (localStorage)              | ✅                                     |
| F-10 | OCR skanów (do 3 stron)                     | ✅                                     |

## Bezpieczeństwo

- Klucz API istnieje wyłącznie jako sekret Workera (`wrangler secret put`) — nie ma go w kodzie,
  w buildzie frontendu ani w historii Git.
- CORS ograniczony do domeny demo; żądania bez nagłówka `Origin` są odrzucane. CORS chroni przed
  innymi stronami w przeglądarce, ale skrypt może podrobić `Origin` — dlatego kwotę AI chronią limity.
- Limity: 8 żądań/min na IP (długi dokument to do 7 żądań) i 12 żądań/min łącznie, rozmiar pliku (10 MB), rozmiar żądania (czytany
  strumieniowo, z przerwaniem po limicie), długość tekstu — także w trybie łączenia fragmentów — liczba
  fragmentów i obrazów.
- Do odpowiedzi API nie trafia treść błędów dostawcy AI; pola spoza schematu dopisane przez model są
  usuwane przy walidacji, zanim wynik zobaczy użytkownik.
- Prompt injection: treść PDF jest przekazywana jako dane w losowo oznaczonym bloku; model ma
  zakaz wykonywania poleceń z dokumentu; wykrytą próbę pokazujemy użytkownikowi.
- Brak `dangerouslySetInnerHTML`; wszystko, co pochodzi z PDF, React renderuje jako tekst.
- Przed wgraniem pliku użytkownik widzi informację, że treść trafia do API AI.

## Uruchomienie lokalne

Wymagania: Node.js 22+, konto Cloudflare (darmowe), klucz Gemini (darmowy).

```bash
npm install
cp .env.example .env
cp worker/.dev.vars.example worker/.dev.vars
```

Uzupełnij `GEMINI_API_KEY` w `worker/.dev.vars`, a potem w dwóch terminalach:

```bash
npm run dev:worker
```

```bash
npm run dev
```

### Zmienne środowiskowe

| Zmienna           | Gdzie                                | Opis                                            |
| ----------------- | ------------------------------------ | ----------------------------------------------- |
| `VITE_API_URL`    | `.env` / zmienna repozytorium GitHub | Adres Workera (to nie jest sekret)              |
| `BASE_PATH`       | build (ustawia workflow)             | Podkatalog GitHub Pages, np. `/pdf-insight/`    |
| `GEMINI_API_KEY`  | sekret Workera / `worker/.dev.vars`  | Klucz Google AI Studio — **tylko backend**      |
| `ALLOWED_ORIGINS` | `worker/wrangler.jsonc`              | Dozwolone originy CORS, rozdzielone przecinkami |
| `GEMINI_MODEL`    | `worker/wrangler.jsonc`              | Identyfikator modelu głównego                   |
| `FALLBACK_MODEL`  | `worker/wrangler.jsonc`              | Identyfikator modelu zapasowego (Workers AI)    |

### Polecenia

| Polecenie           | Działanie                  |
| ------------------- | -------------------------- |
| `npm run lint`      | ESLint + Prettier          |
| `npm run typecheck` | TypeScript strict          |
| `npm test`          | Testy jednostkowe (Vitest) |
| `npm run build`     | Build produkcyjny          |

Wdrożenie krok po kroku: [docs/05-wdrozenie.md](docs/05-wdrozenie.md).

## Znane ograniczenia

- **Darmowe limity API.** Przy dużym ruchu analiza może chwilowo zwrócić błąd „zbyt wiele żądań".
  Limit dzienny nie jest liczony po naszej stronie (wymagałby bazy danych): uporczywe nadużycie z wielu
  adresów IP może wyczerpać dzienną kwotę dostawcy do jej odnowienia.
- **Liczba zdań podsumowania** jest liczona w przybliżeniu (skróty typu „r." czy „S.A.") — wynik spoza
  3–5 zdań dostaje ostrzeżenie, a nie odrzucenie.
- **Model zapasowy** dostaje maks. 30 tys. znaków tekstu i nie czyta skanów; dokument złożony
  wyłącznie ze skanów wymaga modelu głównego.
- **Dane na darmowym planie dostawcy** mogą być wykorzystywane do ulepszania jego usług — nie wgrywaj
  dokumentów poufnych.
- **Skany:** odczytujemy maks. 3 zeskanowane strony na dokument; model zapasowy nie czyta obrazów.
- **Bardzo długie dokumenty:** analizujemy maks. 6 fragmentów po 40 tys. znaków (ok. 100 stron);
  resztę pomijamy i informujemy o tym w wyniku.
- **Tabele i układy wielokolumnowe:** tekst jest odczytywany liniami, więc złożone tabele mogą
  stracić strukturę kolumn.
- **Usuwanie nagłówków i stopek** porównuje linie po zamianie cyfr na `#`; linia identyczna na
  ≥ 60% stron (poza cyframi) zostanie pominięta.
- **Ochrona przed prompt injection** ogranicza ryzyko, ale go nie eliminuje — wynik AI zawsze
  warto zweryfikować.
- **Limit żądań** liczony jest per lokalizacja Cloudflare i jest przybliżony.
- **Hasła:** pliki PDF zabezpieczone hasłem nie są obsługiwane.
