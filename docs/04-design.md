# 04 · Projekt UI

Projekt powstał w **Claude Design** (płótno z pięcioma ekranami), a potem został przeniesiony do
kodu w `src/components/` i `src/styles/global.css`.

Płótno projektu (prywatne, właściciel może je udostępnić): https://claude.ai/artifact/DbRaJeyjDZ6why13a6CKs1

| Ekran                     | Komponent                                               |
| ------------------------- | ------------------------------------------------------- |
| 01 Stan pusty — wgrywanie | `Dropzone`, `PrivacyNotice`, `StepsList`, `HistoryList` |
| 02 Wynik analizy          | `ResultView`                                            |
| 03 Ładowanie              | `ProgressPanel`                                         |
| 04 Błąd z ponowieniem     | `ErrorPanel`                                            |
| 05 Wynik — 360 px         | te same komponenty, media query                         |

## Tokeny

| Token         | Wartość   | Użycie                                |
| ------------- | --------- | ------------------------------------- |
| `--ground`    | `#F3F4F6` | tło strony                            |
| `--surface`   | `#FFFFFF` | karty                                 |
| `--ink`       | `#111418` | tekst główny (ok. 17:1 na tle)        |
| `--ink-muted` | `#555C69` | tekst pomocniczy (ok. 6:1)            |
| `--accent`    | `#2545E6` | akcje główne, fokus (ok. 6:1 z bielą) |
| `--danger`    | `#A3271B` | błędy                                 |

Typografia: Space Grotesk (nagłówki), Inter (tekst), JetBrains Mono (dane, JSON) — wszystkie
hostowane lokalnie przez `@fontsource-variable`.

## Zasady

- Jedna akcja główna na ekran (niebieski przycisk).
- Dane „maszynowe" (kwoty, daty, nazwy plików, JSON) krojem o stałej szerokości.
- Informacja o wysyłce do API AI widoczna **przed** wgraniem pliku.
- Ostrzeżenia bezpieczeństwa i informacja o OCR nad wynikami, nie w stopce.
