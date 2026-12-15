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

## Referencja wizualna

Styl przeniosłem ze swojego wcześniejszego projektu (widżet osadzany w iframe), w którym tokeny
powstają w Tokens Studio i są budowane przez Style Dictionary do zmiennych CSS. Z pliku tokenów
wziąłem motyw „Dark" (domyślny w tamtym projekcie), wariant promieni „Soft", skalę typografii
i krój Geist. Tu tokeny są wpisane ręcznie w `src/styles/global.css` — przy jednym motywie
i ~30 zmiennych potok Style Dictionary byłby przerostem formy.

## Tokeny

| Token                | Wartość     | Źródło (motyw Dark) | Użycie                                    |
| -------------------- | ----------- | ------------------- | ----------------------------------------- |
| `--bg-primary`       | `#0A0A0A`   | neutral.950         | tło strony, tło JSON i nagłówków tabel    |
| `--bg-secondary`     | `#171717`   | neutral.900         | karty, nagłówek                           |
| `--bg-tertiary`      | `#262626`   | neutral.800         | przyciski drugorzędne, chipy              |
| `--text-primary`     | `#FAFAFA`   | neutral.50          | tekst główny (ok. 17:1 na karcie)         |
| `--text-secondary`   | `#D4D4D4`   | neutral.300         | lead, opisy (ok. 12:1)                    |
| `--text-tertiary`    | `#A3A3A3`   | neutral.400         | tekst pomocniczy (ok. 7:1)                |
| `--bg-accent`        | `#FF4C25`   | accent-primary      | akcja główna, fokus (ok. 5,4:1 na karcie) |
| `--bg-accent-alpha`  | `#FF70511F` | accent-alpha        | aktywna strefa upuszczania, typ dokumentu |
| `--border-primary`   | `#404040`   | neutral.700         | obramowania kontrolek                     |
| `--border-secondary` | `#262626`   | neutral.800         | obramowania kart, linie tabel             |
| `--text-error`       | `#F87171`   | red.400             | błędy                                     |
| `--radius-lg … 2xl`  | 8 / 12 / 16 | Radius/Soft         | kontrolki / kafle / karty                 |

Tekst na przycisku głównym jest ciemny (`#0A0A0A`, ok. 5,9:1) — biały na `#FF4C25` miałby tylko
ok. 3,3:1. Tokenu `placeholder` (neutral.500, ok. 4,2:1) nie używam do tekstu.

Typografia: Geist (tekst i nagłówki, wagi 500–700, ujemny tracking nagłówków jak w skali
`title`/`h`), Geist Mono (dane, JSON) — hostowane lokalnie przez `@fontsource-variable`.

## Zasady

- Jedna akcja główna na ekran (pomarańczowy przycisk).
- Dane „maszynowe" (kwoty, daty, nazwy plików, JSON) krojem o stałej szerokości.
- Informacja o wysyłce do API AI widoczna **przed** wgraniem pliku.
- Ostrzeżenia bezpieczeństwa i informacja o OCR nad wynikami, nie w stopce.
