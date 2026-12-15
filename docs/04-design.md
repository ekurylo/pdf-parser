# 04 · Projekt UI

Projekt powstał w **Claude Design** (płótno z pięcioma ekranami), a potem został przeniesiony do
kodu w `src/components/` i `src/styles/global.css`.

Płótno projektu (prywatne, właściciel może je udostępnić): https://claude.ai/artifact/DbRaJeyjDZ6why13a6CKs1

| Ekran                     | Komponent                                                   |
| ------------------------- | ----------------------------------------------------------- |
| 01 Stan pusty — wgrywanie | `Dropzone`, `SamplePreview`, `PrivacyNotice`, `HistoryList` |
| 02 Wynik analizy          | `ResultView`                                                |
| 03 Ładowanie              | `ProgressPanel`                                             |
| 04 Błąd z ponowieniem     | `ErrorPanel`                                                |
| 05 Wynik — 360 px         | te same komponenty, media query                             |

## Referencja wizualna

Styl przeniosłem ze swojego wcześniejszego projektu (widżet osadzany w iframe), w którym tokeny
powstają w Tokens Studio i są budowane przez Style Dictionary do zmiennych CSS. Z pliku tokenów
wziąłem motyw „Dark" (domyślny w tamtym projekcie), wariant promieni „Soft", skalę typografii
i krój Geist. Tu tokeny są wpisane ręcznie w `src/styles/global.css` — przy jednym motywie
i ~30 zmiennych potok Style Dictionary byłby przerostem formy.

## Tokeny

Wartości z motywu „Dark" mojego wcześniejszego projektu; nazwy skrócone do ról.

| Token           | Wartość       | Użycie                                       |
| --------------- | ------------- | -------------------------------------------- |
| `--bg`          | `#0A0A0A`     | tło strony, blok szczegółów błędu            |
| `--panel`       | `#171717`     | panele                                       |
| `--control`     | `#262626`     | przyciski drugorzędne, chipy                 |
| `--line`        | biel 8%       | podziały sekcji i wierszy                    |
| `--line-strong` | biel 14%      | ramki kontrolek, strefa upuszczania          |
| `--text-1`      | `#FAFAFA`     | tekst główny (ok. 17:1 na panelu)            |
| `--text-2`      | `#D4D4D4`     | opisy (ok. 12:1)                             |
| `--text-3`      | `#A3A3A3`     | etykiety, tekst pomocniczy (ok. 7:1)         |
| `--accent`      | `#FF4C25`     | akcja główna, fokus, aktywna zakładka i krok |
| `--radius-*`    | 4 / 8 / 12 px | tagi / kontrolki i chipy / panele            |

Tekst na przycisku głównym jest ciemny (`#0A0A0A`, ok. 5,9:1) — biały na `#FF4C25` miałby tylko
ok. 3,3:1. Numery wierszy w podglądzie JSON (`#6B6B6B`) są dekoracyjne i niezaznaczalne.

Typografia: Geist i Geist Mono (`@fontsource-variable`), pięć stylów: tytuł 32/36, nagłówek 20/24,
tekst 15/22, etykieta 13/16, mikro 11/14 wersalikami. Zasady wyrównań i odstępów oraz ich
pomiar: [06-design-polish.md](06-design-polish.md).

## Zasady

- Jedna akcja główna na ekran (pomarańczowy przycisk); akcent nie służy do dekoracji.
- Dane „maszynowe" (kwoty, daty, nazwy plików, JSON) krojem o stałej szerokości.
- Informacja o wysyłce do API AI widoczna **przed** wgraniem pliku.
- Ostrzeżenia bezpieczeństwa i informacja o OCR nad wynikami, nie w stopce.
