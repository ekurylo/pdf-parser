# 03 · Plan realizacji (fazy)

Każda faza kończy się sprawdzalnym rezultatem i osobnym commitem (Conventional Commits).

| Faza | Zakres                                                                                               | Definicja ukończenia                                                        | Status                     |
| ---- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------- |
| 0    | Research: brief, plik testowy, dostawcy AI, stos, pułapki GitHub Pages                               | `docs/01-research.md`                                                       | ✅                         |
| 1    | Specyfikacja, kontrakt API, model zagrożeń; projekt UI w Claude Design                               | `docs/02-spec.md`, `docs/04-design.md`                                      | ✅                         |
| 2    | Szkielet: Vite + React + TS strict, ESLint, Prettier, Vitest                                         | `npm run lint && npm run typecheck` bez błędów                              | ✅                         |
| 3    | Wspólny schemat Zod + testy walidacji                                                                | Testy schematu przechodzą                                                   | ✅                         |
| 4    | Backend: Worker, CORS, limity, prompt, dostawcy, ponowna próba + testy                               | Testy Workera przechodzą; `wrangler deploy --dry-run` buduje paczkę         | ✅                         |
| 5    | Frontend — logika: walidacja pliku, pdf.js, fragmenty, klient API, historia                          | Testy jednostkowe `lib/`                                                    | ✅                         |
| 6    | Frontend — UI wg projektu: stany pusty / ładowanie / błąd / wynik, eksport JSON                      | Przejście całego przepływu w przeglądarce na pliku testowym (360 i 1280 px) | ✅                         |
| 7    | CI/CD: lint › test › build › deploy (Pages) + deploy Workera                                         | Zielony workflow, działający adres demo                                     | ⏳ wymaga kont właściciela |
| 8    | Weryfikacja na prawdziwym modelu: lista kontrolna z `01-research.md`, czas < 30 s, strojenie promptu | Wynik dla pliku testowego zgodny z listą kontrolną                          | ⏳ wymaga klucza API       |
| 9    | Dokumentacja: README (link, zrzut ekranu), AI_LOG.md, znane ograniczenia                             | Linki uzupełnione, zrzut z działającego demo                                | ⏳ po fazie 7              |

## Kolejność przy braku czasu

MUST (F-01…F-07) → bezpieczeństwo → jakość AI → SHOULD (F-08, F-09) → COULD (F-10).
Funkcje SHOULD/COULD są odcinalne bez ruszania MUST: fragmenty (`lib/text.ts`), historia
(`lib/history.ts`) i skany (`scanImages` w `lib/pdf.ts`) to osobne moduły.

## Ryzyka

| Ryzyko                                               | Prawdopodobieństwo | Plan B                                                                                                         |
| ---------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------- |
| Zły identyfikator modelu / nazwa pola schematu       | średnie            | Zmiana `GEMINI_MODEL` w `wrangler.jsonc`; walidacja Zod działa niezależnie                                     |
| Blokada regionalna Gemini z sieci Cloudflare         | niskie–średnie     | Automatyczny dostawca zapasowy (Workers AI)                                                                    |
| Rate Limiting binding niedostępny na darmowym planie | wystąpiło          | Binding nic nie blokował na produkcji — zastąpiony licznikiem w Durable Object                                 |
| Wyczerpanie darmowego limitu w trakcie oceny         | niskie             | 8 żądań/min/IP, 12/min łącznie, 200/dzień; ponowienia tylko przy błędnej odpowiedzi lub 503; zapasowy dostawca |
| Przekroczenie 30 s                                   | niskie             | Model klasy „flash-lite", jedno żądanie dla typowych dokumentów                                                |
