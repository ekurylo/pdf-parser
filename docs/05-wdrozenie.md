# 05 · Wdrożenie krok po kroku

Potrzebne konta (wszystkie darmowe): GitHub, Cloudflare, Google AI Studio.

## 1. Klucz Gemini

1. Wejdź na https://aistudio.google.com/apikey i utwórz klucz.
2. Sprawdź w AI Studio, jaki model „Flash-Lite" jest dostępny na darmowym planie i jakie ma limity.
   Jeśli identyfikator różni się od `gemini-3.5-flash-lite`, popraw `GEMINI_MODEL` w `worker/wrangler.jsonc`.

Klucza **nie** wklejaj do żadnego pliku w repozytorium ani do czatu.

## 2. Backend (Cloudflare Worker)

```bash
npx wrangler login
```

W `worker/wrangler.jsonc` ustaw `ALLOWED_ORIGINS` na `https://<twoj-login>.github.io` (sam origin, bez ścieżki).

```bash
npx wrangler secret put GEMINI_API_KEY --config worker/wrangler.jsonc
```

```bash
npm run deploy:worker
```

Zapisz adres z wyniku, np. `https://pdf-insight-api.<konto>.workers.dev`.

Szybki test (powinien zwrócić 403 — żądanie bez `Origin`):

```bash
curl -i -X POST https://pdf-insight-api.<konto>.workers.dev/analyze -d '{}'
```

## 3. Repozytorium i GitHub Pages

```bash
gh repo create pdf-insight --public --source=. --remote=origin
```

```bash
gh variable set VITE_API_URL --body "https://pdf-insight-api.<konto>.workers.dev"
```

```bash
gh api -X POST repos/{owner}/pdf-insight/pages -f build_type=workflow
```

(Alternatywnie: Settings → Pages → Source: **GitHub Actions**.)

```bash
git push -u origin main
```

Workflow „CI i deploy" wykona lint › typecheck › testy › build › deploy. Adres demo:
`https://<twoj-login>.github.io/pdf-insight/`.

## 4. (Opcjonalnie) automatyczny deploy Workera

Dodaj sekrety repozytorium `CLOUDFLARE_API_TOKEN` (szablon „Edit Cloudflare Workers") i
`CLOUDFLARE_ACCOUNT_ID`. Bez nich workflow „Deploy backendu" zakończy się błędem — wtedy wdrażaj
ręcznie (`npm run deploy:worker`) albo wyłącz ten workflow.

## 5. Weryfikacja po wdrożeniu

- [ ] Demo otwiera się pod adresem Pages, w konsoli przeglądarki nie ma błędów 404 (worker pdf.js!)
- [ ] „Użyj przykładowej oferty" zwraca wynik w < 30 s
- [ ] Plik testowy z briefu: przejdź listę kontrolną z `docs/01-research.md` (sekcja 2)
- [ ] „Pobierz .json" zapisuje plik zgodny ze schematem
- [ ] `git log -p | grep -i "AIza"` niczego nie znajduje (klucze Google zaczynają się od `AIza`)
- [ ] W zakładce Network odpowiedź `/analyze` ma `Access-Control-Allow-Origin` równy domenie demo

## Praca lokalna

```bash
cp .env.example .env
cp worker/.dev.vars.example worker/.dev.vars
```

```bash
npm run dev:worker
```

```bash
npm run dev
```

`npm run dev:worker` wymaga wcześniejszego `npx wrangler login` (binding Workers AI działa zdalnie).
