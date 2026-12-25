# PAKAI

Your closet, your style. A mobile-first wardrobe and outfit app in English and Bahasa Melayu.

| Folder | What is inside |
|---|---|
| `app/` | The Next.js app, dataset importer and tests |
| `dataset/` | PAKAI Studio 320: men's and women's clothes with their ready outfits |
| `app/public/catalog/` | The Outfit Library built from the dataset |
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

## Outfit Library

`npm run dataset:import` (inside `app`) rebuilds the library from `dataset/`. It works offline, and the published library is replaced only when every step succeeds. Build the app again afterwards.

## Male and Female

One choice (Settings, or the Male/Female switch on any page) applies everywhere. The rule lives in `app/src/lib/eligible.ts` and runs before color, style, weather or AI.

- Male outfits use only male pieces and pieces for both. Female outfits use only female pieces and pieces for both.
- A piece whose collection is unclear is never recommended until you choose it. The Wardrobe tab lists these pieces.
- Nothing is deleted. **All clothes** on the Wardrobe tab shows everything you own.
- Female outfits give full coverage by default. **Modest outfits** in Settings turns this off.
- A model photo appears only with the exact outfit the model wears. Every other outfit shows its real pieces.
- "Ready in closet" counts a piece only when you own it, or own one of the same collection, kind, cut, pattern and nearly the same color.

## Checks (inside `app`)

```
npm run typecheck
npm test
npm run test:e2e
npm run check:gemini
```

The first three use mocked Gemini replies. `check:gemini` needs the running app and uses the real API quota.
