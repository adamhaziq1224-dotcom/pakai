# PAKAI

Your closet, your style. A mobile-first wardrobe and outfit app in English and Bahasa Melayu.

| Folder | What is inside |
|---|---|
| `app/` | The Next.js app, clothing importer and tests |
| `app/public/catalog/` | Imported clothing photos and `catalog.json` |
| `design/` | Design examples |
| `models/` | HD photos of the two PAKAI models (AI-generated) |
| `reference/` | Files of the approved prototype |
| `prototypes/` | Earlier HTML versions |
| `DATA_SOURCES.md` | Where the clothing and trends come from, with licenses |

## Run it

Needs Node.js 22.9 or newer (24 recommended).

```
cd app
npm install
npm run build
npm start
```

Open http://127.0.0.1:3000. Add `?preview=1` for the phone frame.

## Gemini

Copy `app/.env.example` to `app/.env.local` and fill in the key. The key stays on the server and git ignores the file.

| Variable | Meaning |
|---|---|
| `GEMINI_API_KEY` | Turns on photo classification, AI styling and shopping ideas |
| `GEMINI_MODEL` | Optional. Default: `gemini-3.5-flash-lite` |

Without a key the app matches outfits on the device and accepts manual entry.

## Clothing catalog

| Command (inside `app`) | What it does |
|---|---|
| `npm run catalog:import` | First import. Run it again to resume after a stop |
| `npm run catalog:import -- --small` | Three items per group, for a quick check |
| `npm run catalog:sync` | Checks both sources and imports only when one changed |
| `npm run catalog:rollback` | Restores the previous catalog |

A failed run never touches the published catalog. The log is `app/.catalog-cache/import.log`. Build the app again after a catalog change. Labels for already known photos are stored in `app/catalog/labels.json`, so only new photos need Gemini.

A monthly refresh is configured in `.github/workflows/catalog-refresh.yml` and is **off**. To turn it on, add the secret `GEMINI_API_KEY` and the variable `CATALOG_REFRESH` = `on` in the GitHub repository. It opens a pull request with new garments.

## Checks (inside `app`)

```
npm run typecheck
npm test
npm run test:e2e
npm run check:gemini
```

The first three use mocked Gemini replies. `check:gemini` needs the running app and uses the real API quota.
