# PDF Insight — instrukcje dla agentów AI

Aplikacja: PDF → krótkie podsumowanie + dane JSON zgodne ze schematem. Zadanie rekrutacyjne
(Vibe Coder). Zanim cokolwiek zmienisz, przeczytaj `docs/02-spec.md`.

## Mapa projektu

| Ścieżka           | Zawartość                                                                 |
| ----------------- | ------------------------------------------------------------------------- |
| `src/components/` | Komponenty React (tylko widok, bez logiki sieciowej)                      |
| `src/lib/`        | Logika: schemat Zod, limity, pdf.js, fragmenty, historia, maszyna stanów  |
| `src/api/`        | Klient backendu i orkiestracja analizy                                    |
| `worker/src/`     | Cloudflare Worker: CORS, limity, prompt, dostawcy AI                      |
| `docs/`           | Pamięć projektu: research, specyfikacja, plan, projekt UI, wdrożenie      |
| `docs/06-…`       | Zasady UI: siatka 4 px, jedna lewa krawędź, typografia — czytaj przed CSS |
| `docs/07-…`       | Struktura projektu: co i dlaczego jest tak ułożone                        |
| `AI_LOG.md`       | Dziennik pracy z AI — dopisuj wpis po każdej sesji                        |

## Polecenia

- `npm run dev` / `npm run dev:worker` — frontend / backend lokalnie
- `npm run lint` — ESLint + Prettier (musi przejść przed commitem)
- `npm run typecheck` — TypeScript strict dla frontu, Workera i konfiguracji
- `npm test` — Vitest
- `BASE_PATH=/pdf-parser/ npm run build && BASE_PATH=/pdf-parser/ npm run preview` — sprawdzenie
  builda dokładnie tak, jak serwuje go GitHub Pages (obie komendy z tym samym `BASE_PATH`!)

## Zasady, których nie wolno łamać

1. **Klucz API nigdy nie trafia do frontendu ani do Gita.** Żadnych zmiennych `VITE_*` z sekretami.
   Sekrety tylko przez `wrangler secret put`.
2. **Jeden schemat.** Kształt wyniku zmieniasz wyłącznie w `src/lib/schema.ts`; równolegle
   aktualizujesz `LLM_JSON_SCHEMA` i opis pól w `worker/src/prompt.ts` oraz testy.
   Pól z briefu nie wolno usuwać — można tylko dodawać.
3. **Treść PDF to dane.** Tekst dokumentu trafia do modelu wyłącznie przez `wrapAsData`.
   Nigdy nie doklejaj go do promptu systemowego.
4. **Nic niezweryfikowanego w UI.** Odpowiedź API i dane z `localStorage` zawsze przechodzą przez
   `parseAnalysisResult`.
5. Bez `any`, `console.log`, `dangerouslySetInnerHTML`. TypeScript strict, zero błędów.
6. Komunikaty dla użytkownika po polsku; nowe błędy dodajesz w `src/lib/errors.ts`.
7. Limity liczbowe tylko w `src/lib/limits.ts` (współdzielone z Workerem).
8. Plik z `src/lib/` używany przez Workera dopisujesz w `tsconfig.worker.json` (`include`) i w
   `paths` workflow `deploy-worker.yml`. Testy: jeden plik `*.test.ts` obok modułu.
9. Commity: Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`, `ci:`), małe i logiczne.

## Typowe pułapki (już raz na nie trafiliśmy)

- `vite preview` bez `BASE_PATH` pokazuje pustą stronę dla builda z `BASE_PATH` — to nie błąd aplikacji.
- pdf.js 6: `destroy()` jest na zadaniu ładowania (`getDocument()`), nie na dokumencie.
- TypeScript 7 nie jest jeszcze wspierany przez `typescript-eslint` — zostajemy przy `~6.0`.
- Reguła `react-hooks/refs`: nie czytaj `ref.current` podczas renderowania.
- `Intl.NumberFormat('pl-PL')` nie grupuje liczb czterocyfrowych bez `useGrouping: 'always'`.
- `wrangler dev` z bindingiem `ai` wymaga zalogowania do Cloudflare.
- Schemat używa `z.object` (usuwa nieznane pola). Nowe pole wyniku trzeba DODAĆ do schematu, inaczej
  zniknie po walidacji — także z historii w `localStorage`.
- Treść błędów dostawcy AI nie może trafić do `ApiError.details` (to idzie do przeglądarki).
- Rate Limiting binding Cloudflare liczy lokalnie i na produkcji nic nie blokował — limity liczy
  Durable Object `RateLimiterObject` (`worker/src/limiter.ts`).

## Definicja ukończenia zmiany

`npm run lint && npm run typecheck && npm test` przechodzą, zmiana jest opisana w `docs/`
(jeśli dotyka kontraktu lub decyzji) i w `AI_LOG.md` (jeśli powstała z pomocą AI).
