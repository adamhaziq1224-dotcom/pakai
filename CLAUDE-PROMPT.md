# Build PAKAI from the approved prototype

Act as the lead product engineer for PAKAI, a mobile-first personal wardrobe and outfit styling app. Implement a working app in this project. Start by inspecting the supplied reference, then write the code, run it, test the main flows, and fix problems. Continue through implementation without stopping at a plan.

## Start with the approved design

- Open `PAKAI-Full-App.html` in a browser to see the complete five-page experience. Open `PAKAI-AI-Screen.html` to see the approved Pakai AI form. If the references differ, the focused screen controls the form layout and the full app controls navigation.
- For source review, start with `reference/index.html`, `reference/app.css`, `reference/app.js`, and `reference/focus.css`. The large standalone HTML files contain embedded images. Use the six local JPEG sheets in `reference/images/` and the existing crop calculations. Preserve the references and implement the app separately in `app/`.
- Preserve the plum header, hanger icon, peach first A in PAKAI, warm background, white rounded panels, pill controls, typography, spacing and bottom navigation. Keep English and Bahasa Melayu, including errors, empty states and image descriptions. The desktop testing sidebar, phone border and simulated status bar belong only in a preview mode.
- Keep the interface comfortable at 360, 390 and 430 px wide. Use accessible controls, visible focus, readable contrast, keyboard-friendly dialogs and safe-area padding. Make the bottom tabs stay visible without hiding content. Avoid horizontal page overflow.

## The five tabs

1. **Home.** Lead with the compact swipeable featured carousel. Keep the white overlay, outfit name, style, piece count, plum arrow and slide dots. Then show My Wardrobe with circular category thumbnails and counts, My Possible Outfits, Popular Outfit, Sample, and Shop the Look, in that order. Keep the 100 sample outfits, shuffle, bookmarks, filter counts and sorting. Use the existing curated trend sources. Label trend examples as curated unless live popularity data is available.
2. **Wardrobe.** Separate Sample and My uploads only. Support Tops, Bottoms, Shoes, Outerwear and Extras. Show bookmarked samples in Sample. Let people edit, remove or pin a garment and start styling from it. Never count sample clothing as owned in uploads-only mode.
3. **Pakai AI.** Follow the form-first flow below. Keep the sparkle icon and the tab label “Pakai AI”.
4. **Upload.** Support a phone camera, gallery, preview, retake and manual entry. Let the user review and correct the name, category, dominant color, and applicable accessory preference before saving. Offer explicit classification with Gemini. Saved pieces must immediately become available to the wardrobe and stylist.
5. **Saved.** Keep saved outfits, their exact garment references and optional upgrades across reloads. Let the user reopen, restyle and remove them. Handle deleted garments gracefully.

## Pakai AI is a two-step experience

Keep Outfit, Palette and Styling tabs. Opening Outfit shows only the preference form. Do not show a result card, clothing grid or extra quick-style controls above the form. The first outfit appears after the user taps **Create my outfit**.

- **Where are you going?** Dinner, Class & Campus, Office & Pitch, Casual Day, Date Night, Festive & Open House, Active & Errands.
- **Style direction** offers Smart Casual, Minimalist, Streetwear, Classic Tailored, Modest Chic, Relaxed Comfort.
- **My Closet Only** uses only the active wardrobe. **+ Upgrade Piece** suggests at most one complementary item the user lacks. Show it separately with a reason and shopping action. If nothing useful is missing, say so. Start the demo on Office & Pitch, Minimalist, My Closet Only.
- **Palette** retains the eight presets, custom colors, Palette, Tonal and Contrast matching, and the closest available wardrobe colors.
- **Styling** retains mild, hot, cool and rain simulation, footwear options, accessories on or off, Male/Female preference, Unisex tags and Keep one piece. Pinned items take priority. Keep choices when switching tabs and returning from results.
- **Results** show a model preview, exact garment thumbnails, readiness count, target versus outfit colors, styling explanation, optional upgrade, Save, Try another combination, Compare and Edit preferences. Edit preferences must return to the completed form with all choices intact. If required garments are missing, identify them and offer Upload.

## Outfit presentation

Use the same card design across suggested, popular, sample, shopping and saved looks. Show a landscape photo, floating white title panel and arrow, then circular garment thumbnails with labels and counts. Tapping opens a scrollable detail sheet with a head-to-shoes model image, “Why this outfit works”, styling tip and exact garment breakdown. Never place text over the shoes. Keep the recurring male and female model options. The existing photographs are illustrative. Make that clear when a photo differs from the actual pieces. Preserve scroll position on close.

## Engineering and Gemini

Use an existing stack if present. Otherwise use Next.js, TypeScript and server-side routes. Reuse the working prototype logic where useful. Move data, matching rules, localization and UI components into maintainable modules. Use IndexedDB for local wardrobe photos and records with stable IDs. Keep photos local by default and handle storage failures visibly.

Implement Gemini as a server-side integration using the official supported SDK. Check current model availability and make the model configurable. Use environment variables `GEMINI_API_KEY` and `GEMINI_MODEL`. Include an example environment file with empty values. Keep credentials out of frontend code, logs and version control.

- **Classification** sends a resized photo only after the user requests analysis. Validate file type and size, explain the transfer and never log the image. Return validated structured garment metadata. Without a key, offer manual entry and a clearly labeled sample demo.
- **Styling** sends garment IDs and relevant metadata with the selected preferences. Validate returned IDs against the active wardrobe, honor the pin and accessory settings, and reject invented owned pieces. Keep local matching as a fallback. Explain when a result is generated locally.
- **Shopping** suggests missing pieces, search names, a reason, possible retailers and working Google search links. Build links from encoded queries. Do not invent verified inventory, prices, availability or social engagement. Keep optional purchases distinct from owned items.
- Add loading, retry, timeout, cancellation and missing-key states. Validate model responses and treat user-entered text as data. The app must remain usable without network access to Gemini.

## Verify and deliver

Run type checks, tests and a production build. Test all five tabs at phone widths. Cover the 7 × 6 × 2 preference combinations, uploads-only isolation, an empty wardrobe, a pinned item, no duplicate upgrade, language switching, save/reload, missing API key and simulated API errors. Confirm that changing a preference does not reveal a result before submission. Compare the Home, Pakai AI form, result and full-length detail views against the supplied references.

Provide a README with exact setup and run commands, environment configuration and a short manual test checklist. Finish with the local preview URL, the files changed, checks passed and any remaining limitations. Clearly distinguish mocked tests from live Gemini calls. Keep deployment and paid services off until I request them.
