# 06 · Dopracowanie UI — research, specyfikacja, plan

Cel: interfejs ma wyglądać na ręcznie dopracowany, a nie „wygenerowany". Zakres to wyłącznie
warstwa widoku (`src/components/`, `src/styles/`); logika, schemat i worker zostają bez zmian.

## 1. Research

### 1.1 Źródła

| Źródło                                                          | Status                                                                  |
| --------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Vercel Web Interface Guidelines (repo `vercel-labs`, README)    | przeczytane w całości                                                   |
| Rauno Freiberg, `interfaces` (README)                           | przeczytane                                                             |
| Emil Kowalski / Jakub Krehel — wytyczne animacji i detali       | przeczytane                                                             |
| APCA (repo `Myndex/SAPC-APCA`)                                  | przeczytane                                                             |
| Listy „AI slop" (społecznościowe: `ux-skill`, `impeccable`)     | przeczytane; to opinie, nie norma                                       |
| Geist (vercel.com/geist), Material dark theme, Linear, NN/g     | **niezweryfikowane** — tylko fragmenty z wyszukiwarki, host zablokowany |
| Tokeny mojego wcześniejszego projektu (motyw Dark, Radius/Soft) | przeczytane (plik tokenów)                                              |

### 1.2 Zasady, które przyjmuję

Zweryfikowane u źródła:

1. Promienie zagnieżdżone: promień dziecka ≤ promień rodzica; promień zależy od roli elementu.
2. Stan `:hover`, `:active`, `:focus-visible` ma większy kontrast niż stan spoczynku.
3. Liczby do porównywania: `tabular-nums`; kwoty zawsze z 2 miejscami; twarda spacja w „10 MB".
4. Animuję tylko `transform` i `opacity`, nigdy `transition: all`; ≤ 200 ms, ease-out;
   `prefers-reduced-motion` wyłącza ruch.
5. Wskaźnik ładowania pojawia się z opóźnieniem ~150–300 ms i nie znika szybciej niż po ~300 ms.
6. Status nigdy samym kolorem — zawsze z etykietą; zmiany asynchroniczne przez `aria-live`.
7. Błąd mówi, jak go naprawić; przyciski nazywają czynność.
8. Cel dotyku ≥ 44 px na telefonie; widoczny obszar = obszar kliknięcia.
9. Waga fontu nie zmienia się przy hover/zaznaczeniu (brak przeskoku układu).
10. Numery wierszy w podglądzie kodu nie są zaznaczalne; potwierdzenie kopiowania przy przycisku.
11. `color-scheme: dark` i `<meta name="theme-color">` zgodny z tłem.
12. Kontrast (WCAG 2, policzone): akcent na tle 5,95:1; ciemny tekst na akcencie 5,95:1;
    biały na akcencie 3,33:1 (odrzucony); `#737373` na tle 4,18:1 (nie do tekstu).

Niezweryfikowane (traktuję jako wskazówki, nie cytuję w README):

13. W ciemnym motywie głębię buduje jasność powierzchni, nie cień.
14. Obramowania półprzezroczyste (biel ~8–10% alfa) zamiast szarości.
15. Układ: wyrównanie do lewej, asymetria, jeden punkt ciężkości na ekran.

### 1.3 Audyt obecnego UI

| #   | Problem                                                                              | Ekran     | Zasada |
| --- | ------------------------------------------------------------------------------------ | --------- | ------ |
| A1  | Nagłówek + przerywana strefa + rząd 4 identycznych kart „Krok 1–4"                   | pusty     | 15     |
| A2  | Prawa połowa ekranu pusta; użytkownik nie widzi, co dostanie                         | pusty     | 15     |
| A3  | Ta sama karta 16 px na wszystko, karty w kartach (nagłówek tabeli)                   | wynik     | 1      |
| A4  | Metadane dokumentu jako „pigułki"; typ, język, strony i data mają tę samą wagę       | wynik     | —      |
| A5  | Daty i kwoty w identycznych tabelach; daty nie są posortowane                        | wynik     | 3      |
| A6  | Podgląd JSON bez kolorowania składni i numerów wierszy                               | wynik     | 10     |
| A7  | Kroki ładowania bez połączenia; pasek „biega" bez związku z krokami                  | ładowanie | 5, 6   |
| A8  | Brak stanów `:hover`/`:active` na kartach historii, brak przejść                     | wszystkie | 2, 4   |
| A9  | Wysokości kontrolek 44/48 px i odstępy 10/12/14/16/20/24/28 px bez wspólnej siatki   | wszystkie | —      |
| A10 | Ostrzeżenie o API AI jest najgłośniejszym elementem ekranu (pełna ramka + tło)       | pusty     | 15     |
| A11 | Brak `theme-color`; pasek przeglądarki na telefonie jest jasny                       | telefon   | 11     |
| A12 | Na telefonie dwa przyciski pełnej szerokości nad treścią wypychają wynik pod zgięcie | wynik 360 | 8      |

### 1.4 Wyrównania i odstępy — pomiar makiet

Makiety zmierzyłem skryptem (Playwright): lewa krawędź każdego tekstu, każdy `padding`/`gap`
i wysokość każdej kontrolki. Wynik pierwszej wersji ekranu wyniku i poprawki:

| Pomiar                                                               | Poprawka                                                                |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Kolumna treści miała 5 lewych krawędzi (272, 281, 288, 292, 308 px)  | jedna krawędź: znaczniki listy i osi czasu wiszą w rynnie po lewej      |
| Liczby w tabeli kwot zaczynały się 36 px od krawędzi kolumny         | kolejność kolumn: kontekst · kwota · waluta; liczby dosunięte do prawej |
| Tekst ostrzeżenia 14 px w prawo od tytułu                            | linia ostrzeżenia wisi w marginesie, tekst na krawędzi strony           |
| Etykieta sekcji ustawiana „na oko" (`padding-top` 4 i 7 px)          | wyrównanie do linii bazowej pierwszego wiersza treści                   |
| Odstępy poza siatką: 5, 6, 7, 10 px (chipy, wiersze listy definicji) | wszystko na siatce 4 px; wyjątek: `padding` pomniejszony o 1 px ramki   |
| Ładowanie: 4 lewe krawędzie (49, 57, 81, 89 px)                      | wiersz pliku ma ten sam odstęp co treść panelu: 2 krawędzie (57, 89 px) |
| Tekst przycisku „Wyczyść historię" 8 px przed prawą krawędzią        | ujemny margines o szerokość `padding`                                   |

Zasady, które z tego wynikają (obowiązują też w kodzie):

1. W jednej kolumnie jest jedna lewa krawędź tekstu. Znaczniki, kropki i linie akcentu wiszą
   poza nią.
2. Pola z tłem wyrównuję krawędzią pola, tekst bez tła — krawędzią tekstu.
3. Liczby do prawej, w tej samej kolumnie co ich nagłówek; tekst do lewej.
4. Etykieta obok treści stoi na tej samej linii bazowej co pierwszy wiersz treści.
5. Odstępy: 4, 8, 12, 16, 24, 32, 48 px. Element z ramką 1 px ma `padding` mniejszy o 1 px.
6. Kontrolki mają dwie wysokości: 40 px (akcje) i 32 px (nagłówek, wiersz pliku); 44 px na telefonie.
7. Odstęp wewnątrz grupy jest mniejszy niż między grupami (8 → 16 → 24 → 48 px).

## 2. Specyfikacja

### 2.1 Kierunek

Narzędzie robocze, nie strona marketingowa: gęste, wyrównane do lewej, zbudowane z linii
i typografii, a nie z kart. Jedyny mocny akcent na ekran to akcja główna. Charakter nadają
detale właściwe dla tematu: krój o stałej szerokości dla danych, etykiety pól zgodne z kluczami
JSON, oś czasu dla dat.

### 2.2 Podstawy

| Obszar       | Decyzja                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| Siatka       | odstępy tylko 4, 8, 12, 16, 24, 32, 48 px (tokeny `--space-*`)                                        |
| Typografia   | 5 stylów: tytuł 32/36 · nagłówek 20/24 · tekst 15/22 · etykieta 13/16 · mikro 11/14 wersaliki +0,06em |
| Promienie    | kontrolki i chipy 8 px · karty 12 px · nic większego; elementy w karcie ≤ 8 px                        |
| Powierzchnie | tło `#0A0A0A` → panel `#171717` → kontrolka `#262626`; bez cieni                                      |
| Linie        | `rgb(255 255 255 / 8%)` dla podziałów, `/ 14%` dla kontrolek                                          |
| Akcent       | tylko: przycisk główny, fokus, aktywna strefa upuszczania, aktywny krok                               |
| Kontrolki    | jedna wysokość 40 px (44 px poniżej 560 px szerokości)                                                |
| Ruch         | 120 ms ease-out na `background-color`, `border-color`, `opacity`, `transform`                         |

### 2.3 Ekrany

**Stan pusty.** Dwie kolumny (7 + 5) od 960 px.

- Lewa: tytuł, jedno zdanie, strefa upuszczania (ciągła linia, wypełnienie, wysokość ~200 px),
  pod nią w jednym wierszu ograniczenia pliku i link do przykładu. Informacja o API AI jako
  spokojny wiersz z ikoną i lewą krawędzią w kolorze ostrzeżenia — widoczna przed wgraniem.
- Prawa: panel „Co otrzymasz" — prawdziwy fragment wyniku dla przykładowej oferty
  (ten sam komponent podglądu JSON co w wyniku). Zastępuje karty „Krok 1–4".
- Pod spodem: historia jako lista wierszy w jednym panelu (typ · tytuł · strony · data),
  z `:hover` i strzałką; pusty stan to jedno zdanie, bez ramki.

**Ładowanie.** Wiersz pliku (nazwa, rozmiar, „Anuluj"), pod nim pionowy stepper z linią łączącą
kroki; aktywny krok ma licznik sekund. Pasek nieokreślony tylko jako cienka linia na górnej
krawędzi panelu. Panel pojawia się po 200 ms.

**Wynik.** Dwie kolumny od 960 px: treść + boczny panel 280 px (przyklejony).

- Nagłówek: nazwa pliku (mikro, mono), tytuł, po prawej „Kopiuj JSON" i „Pobierz .json".
- Panel boczny „Dokument": lista definicji — typ, język, strony, data, model, czas analizy,
  strony odczytane z obrazu. Zastępuje pigułki.
- Zakładki „Wyniki / Podgląd JSON" jako podkreślane karty na pełną szerokość
  (nadal `button` z `aria-pressed`).
- Sekcje oddzielone linią, nie kartami; nagłówek sekcji = etykieta mikro + liczba pozycji.
  - Podsumowanie: tekst 17/28, maks. 68 znaków w wierszu.
  - Kluczowe punkty: lista z kwadratowym znacznikiem.
  - Kwoty: tabela kontekst · kwota · waluta, wartości do prawej, `tabular-nums`.
  - Daty: oś czasu posortowana rosnąco (tylko w widoku; JSON bez zmian).
  - Podmioty: dwie grupy, chipy 8 px. Słowa kluczowe: chipy mono z obramowaniem.
- Ostrzeżenia (OCR, podejrzenie wstrzyknięcia poleceń): wiersz z ikoną nad zakładkami.
- Podgląd JSON: kolorowanie składni (klucz / tekst / liczba / `null`), numery wierszy
  niezaznaczalne, bez `dangerouslySetInnerHTML` — tokenizer zwraca tablicę tokenów, React
  renderuje je jako `<span>`.

**Błąd.** Ten sam układ co ładowanie: wiersz pliku, tytuł, jedno zdanie „co zrobić", blok
szczegółów mono, przyciski. Bez dużej ikony w kafelku.

**Telefon (360 px).** Jedna kolumna; panel „Dokument" jako siatka 2 × n nad treścią; akcje
w przyklejonym pasku na dole (dwa przyciski obok siebie, 44 px).

### 2.4 Kryteria akceptacji

- [x] Żaden wymóg F-01…F-09 nie traci funkcji; test e2e przechodzi bez zmian asercji.
- [x] `npm run lint`, `npm run typecheck`, `npm test` zielone; nowy test tokenizera JSON
      (złożenie tokenów = tekst wejściowy).
- [x] Brak poziomego przewijania przy 360 px; cele dotyku ≥ 44 px.
- [x] Każdy tekst ≥ 4,5:1 (skrypt kontrastu); fokus widoczny na każdej kontrolce.
- [x] Skrypt pomiarowy: jedna lewa krawędź tekstu w kolumnie, brak odstępów poza siatką 4 px.
- [x] Brak `transition: all`; `prefers-reduced-motion` wyłącza animacje.
- [x] Makiety w Claude Design i aplikacja pokazują to samo.

## 3. Plan

| Faza | Zakres                                                                                   | Wynik / kontrola                        |
| ---- | ---------------------------------------------------------------------------------------- | --------------------------------------- |
| P1   | Makiety 5 ekranów w Claude Design według 2.3                                             | akceptacja kierunku przed kodem         |
| P2   | Tokeny (`--space-*`, typografia, linie), `theme-color`, reset stanów kontrolek           | lint; zrzuty „przed/po"                 |
| P3   | Stan pusty: układ 7 + 5, strefa upuszczania, panel „Co otrzymasz", historia jako wiersze | e2e: wgrywanie, przykład, klawiatura    |
| P4   | Wynik: panel „Dokument", sekcje, oś czasu dat, tabela kwot, zakładki                     | e2e: wynik, pobranie, 360 px            |
| P5   | Podgląd JSON: tokenizer + test jednostkowy, numery wierszy                               | `npm test`                              |
| P6   | Ładowanie i błąd: wiersz pliku, stepper, opóźnienie wskaźnika                            | e2e: błąd → ponowienie                  |
| P7   | Telefon: pasek akcji, siatka metadanych; przegląd kontrastu i fokusu                     | skrypt kontrastu, zrzuty 360 px         |
| P8   | Zrzut do README, `docs/04-design.md`, wpis w `AI_LOG.md`                                 | commity `style:` / `feat(ui):` per faza |

Ryzyko: termin oddania. P2–P7 to ok. 2–3 godziny pracy z weryfikacją; wdrożenie demo
(`docs/05-wdrozenie.md`) ma pierwszeństwo, bo brak działającego demo dyskwalifikuje.
