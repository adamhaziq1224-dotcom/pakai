# PAKAI — Replace demo content with an automatic fashion catalog

Work directly in my existing PAKAI project. Implement and test this change end to end. Start by inspecting the repository and running the current app. Continue through dataset discovery, import, UI integration and verification. A plan or a list of dataset links alone is insufficient.

If the project contains only my HTML prototypes, use the approved full app and Pakai AI screen as visual references and build the implementation in the app folder. If the app already exists, update it in place. This task supersedes earlier instructions to keep example content or a fixed number of sample outfits. Preserve the original reference files.

## 1. Remove demo content from the running app

Find and replace all hardcoded example garments, demo wardrobes, preset outfit combinations, fake product suggestions, placeholder model photos, invented prices, sample upload buttons, simulated AI responses and static “viral” lists. Remove dependencies on fixed array positions, embedded demo image sheets and assumptions like “the first 25 items are samples.” Keep design assets such as the PAKAI logo, icons, colors, palette controls, style choices and translations.

Migrate existing user data safely. Preserve real uploads, photos, edited metadata, personal preferences, bookmarks and saved looks. Back up before migration. Never classify a user record as demo content just because its name matches an example. If a saved look depends on a retired demo item, retain its history and mark the piece unavailable. Do not erase a database or reset browser storage.

## 2. Find and evaluate real fashion datasets yourself

Use web research and official dataset pages, repositories or APIs. Compare relevant sources on Hugging Face, Kaggle, university research sites, openly licensed image collections and authorized retailer feeds. Search for both garment-level data and outfit combinations. Do not assume a dataset is reusable because it is publicly downloadable.

Independently select the best usable source or combination of sources. Prefer documented licenses permitting the intended app use, redistribution of displayed images, reliable downloads without credentials, useful clothing categories, diverse styles and sufficient image quality. Verify image rights separately from metadata and code licenses. Record the source URL, version, license URL, attribution, restrictions, actual downloaded counts and selection rationale in DATA_SOURCES.md.

Use the available tools to download, inspect and import the data yourself. Do not ask me to manually find datasets, prepare CSV files, upload clothing images or copy product records. If a provider requires a login, payment, unavailable key or manual license acceptance, try another suitable source. Do not bypass access controls or accept legal terms on my behalf. If no usable source exists for a specific feature, finish the other features, implement its importer and show a clear empty state. Report the exact blocker.

## 3. Build a repeatable import process

- Inspect the actual schema and sample records before writing a source adapter. Use stable source IDs. Store source, attribution, license and import timestamps with each record.
- Normalize garments into Tops, Bottoms, Shoes, Outerwear and Accessories. Preserve other supported categories when appropriate. Store name, subtype, colors, image reference, style, occasion, season, material and fit where available. Distinguish source metadata from inferred labels and leave unknown fields empty.
- Validate images, reject corrupt or unrelated records, deduplicate by source ID and content hash, and generate efficient thumbnails where the license permits. Keep the original image proportions. Exclude missing-image records from visual recommendations.
- Import a small verified batch first, inspect the results, then scale up within available storage and bandwidth. Aim for at least 100 distinct usable outfits if the licensed data supports it. Never pad counts with duplicates or invented records.
- Use real outfit associations when available. If only individual garments are available, create combinations from actual imported garment IDs using compatibility rules or Gemini. Label these as PAKAI-generated combinations and preserve the distinction from source-provided outfits.
- Add one documented import command and a repeatable sync command appropriate to this repository. Run the first import now. Include bounded retries, validation, resumable batches, duplicate-safe updates, logs and rollback on failure. A second run must not duplicate records. Keep the last successful catalog available during source outages.
- Configure automatic refresh using the project's existing scheduler if available. Otherwise provide a deployable scheduled job and document its activation. Do not run bulk dataset downloads in a visitor's browser or on every page load.

## 4. Connect real data to every page

Preserve the approved plum and peach branding, bilingual English and Bahasa Melayu controls, five bottom tabs, compact featured carousel, floating white outfit panels, circular clothing thumbnails, full-length detail photos, descriptions and styling tips.

- **Home** — Keep My Wardrobe, My Possible Outfits, Popular Outfit, the catalog section and Shop the Look in that order. Rename the old Sample section to Outfit Library. Replace “See all 100” and other fixed counters with live counts. Preserve Find, filters, sorting, saving and scrolling.
- **Wardrobe** — Keep My Uploads and Outfit Library separate. A new user starts with zero owned items. Browsing or bookmarking a catalog item must never make it owned. Allow an explicit “I own this” action with confirmation and an undo option. Keep the library available to new users immediately after import.
- **Pakai AI** — Preserve the approved form-first screen. Show Outfit, Palette and Styling, all seven occasions, six style directions, weather, footwear, accessory preferences and Keep one piece. Show the result only after Create my outfit. My Closet Only must use actual owned IDs exclusively. If an essential category is missing, explain what to add. + Upgrade Piece may suggest at most one non-owned item. Show exactly which item is missing and preserve selections when editing.
- **Upload** — Replace filename guesses and simulated classification with real image classification through server-side Gemini when configured. Ask before sending a photo. Allow manual entry and correction, including when Gemini is unavailable. Save confirmed items into the personal wardrobe and make them immediately available to Pakai AI.
- **Saved** — Persist saved outfits and library bookmarks with stable identifiers. Restore them after refresh and catalog sync. Handle removed products gracefully.

Use outfit photos only when they correspond to the displayed items. For garment-only data, create a clean flat lay using the actual garment images. Never present an unrelated model photo as the exact outfit. Preserve full-length framing and the model selector where genuine matching assets exist.

For Popular Outfit, use permitted, verifiable trend sources with links and dates. If live TikTok or Instagram data is unavailable, use accurate labels such as “Catalog picks” or “Most saved” only when supported by the data. For Shop the Look, use verified product records and merchant links where available. Otherwise offer labeled Google searches based on real garment names. Do not invent stock, prices, retailers, popularity metrics or purchase links.

## 5. Test and deliver

Run the app, actual importer, repeat sync, automated tests and production build. Test a new empty account, real uploads, a saved library look, My Closet Only, one optional upgrade, unavailable Gemini, failed sync and reload persistence. Verify all visible images resolve and that a public catalog record never leaks into the owned wardrobe. Check the layout at phone widths of 360, 390 and 430 pixels. Keep secrets on the server and out of source control.

Finish with a working local preview, import and refresh commands, source and license links, actual counts of unique garments, valid images, original outfits and generated combinations, plus the tests run and any unresolved restrictions. Clearly state whether scheduled refresh is active or only configured. Never claim that a dataset, integration or scheduled job is live without verifying it.
