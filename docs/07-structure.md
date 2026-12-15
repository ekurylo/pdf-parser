# 07 · Struktura projektu — research i decyzje

## Źródła

| Źródło                                                                 | Status                              |
| ---------------------------------------------------------------------- | ----------------------------------- |
| bulletproof-react, `docs/project-structure.md`                         | przeczytane                         |
| Szablon `create-vite` react-ts (`tsconfig*.json`)                      | przeczytane                         |
| Dokumentacja Cloudflare Workers (repo `cloudflare-docs`): TS, testy    | przeczytane                         |
| Anthropic: pamięć projektu / `CLAUDE.md` (code.claude.com/docs/memory) | przeczytane                         |
| react.dev FAQ, Kent C. Dodds (kolokacja testów)                        | niezweryfikowane — host zablokowany |

## Wnioski

1. **Płaskie `components/ lib/ api/`** pasuje do aplikacji z jednym ekranem i ~11 komponentami.
   Foldery `features/` (bulletproof-react) mają sens przy wielu niezależnych funkcjach — tu
   dodałyby strukturę bez zawartości. Brief i tak wymaga `components/ lib/ api/`.
2. **Kod współdzielony z Workerem** importujemy względnie z `src/lib/`. Workspaces npm albo
   `packages/shared` zmieniłyby CI, tsconfig i rozwiązywanie modułów w Vite i Wrangler bez
   korzyści dla projektu tej wielkości.
3. **Referencje TypeScript** jak w szablonie `create-vite` (`tsconfig.app` + `tsconfig.node`)
   plus trzecia dla Workera i wspólny `tsconfig.base.json`.
4. **Testy obok kodu**, jeden plik na moduł (`history.test.ts`, `text.test.ts`…).
5. **`CLAUDE.md`** krótki (< 200 linii): polecenia, mapa, zasady „zawsze/nigdy”, pułapki.

## Wprowadzone zmiany

| Zmiana                                                                 | Powód                                                                          |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Testy rozbite na pliki per moduł (z `lib.test.ts` i `view.test.ts`)    | Konwencja; łatwiej znaleźć test do modułu                                      |
| Usunięte `@testing-library/*`, `src/test-setup.ts`, `globals` w Vitest | Nieużywane; testy importują `vitest` jawnie                                    |
| `src/lib/apiErrors.ts`: jedna lista kodów błędów API                   | Worker i frontend mapują kody z tej samej listy — kompilator pilnuje zgodności |
| `engines.node >= 22` i `.nvmrc`                                        | Ta sama wersja Node lokalnie i w CI                                            |
| Deploy Workera uruchamia się też po zmianie tsconfig, ESLint, Prettier | Te pliki zmieniają bramki sprawdzane przed deployem                            |
| Usunięty nieużywany eksport `DocumentType`, pusty folder `tests/`      | Martwy kod                                                                     |

## Świadomie bez zmian

| Pomysł                                                      | Dlaczego nie                                                                      |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `features/`, workspaces, aliasy ścieżek                     | Brief wymaga `components/ lib/ api/`; koszt bez korzyści                          |
| `wrangler types` zamiast ręcznego `Env`                     | Ręczny `Env` ma minimalną powierzchnię, którą łatwo podmienić w testach           |
| `@cloudflare/vitest-plugin`                                 | Nowa zależność; Workers AI i tak trzeba mockować; testy w Node działają           |
| Przeniesienie `useAnalysis` z `lib/` do `hooks/`            | Hook zależy od `api/`, ale przeniesienie zmienia mapę projektu tuż przed terminem |
| Wspólny schemat żądania (`request.ts`) dla frontu i Workera | Poprawne, ale większa zmiana; dziś frontend buduje żądanie w jednym miejscu       |
| `wrangler.jsonc` w katalogu głównym                         | Zepsułoby ścieżki `main`/`$schema` i oba workflow                                 |

## Zasada do pilnowania

Pliki z `src/lib/` używane przez Workera są wymienione w dwóch miejscach:
`tsconfig.worker.json` (`include`) i `.github/workflows/deploy-worker.yml` (`paths`).
Nowy plik współdzielony trzeba dopisać w obu.
