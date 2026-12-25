# Data sources

## Clothes: PAKAI Studio 320
The project owner's own dataset, stored in `dataset/`. It replaced the earlier photo catalog on 26 December 2026.

| Count | Men | Women |
|---|---|---|
| Garments | 160 | 160 |
| Tops | 80 | 60 |
| Baju kurung | 0 | 20 |
| Pants / outerwear / shoes / accessories | 25 / 20 / 25 / 10 | 25 / 20 / 25 / 10 |

- **Photos:** 280 x 280 px, saved as WebP and otherwise unchanged.
- **Gender:** taken from the `collection` field. The importer stops if it disagrees with the Men or Women folder.
- **IDs:** the dataset uses WO001 to WO020 for both kurung and women's jackets. The app calls the kurung WK001 to WK020.
- **Added for PAKAI:** Malay names, fabric, cut, occasions, weather and coverage come from rules in `app/catalog/dataset-labels.mjs`, based on each item's name and category. The color value is measured from the photo.

## Preset clothes
The 25 clothes from the PAKAI prototype are stored as `dataset/presets.json` with photos in the Men and Women folders. 13 suit both collections and have a copy in each (MD and WD codes). 12 are women's designs. They are AI-generated.

## Outfits
The 70 outfits in `dataset/outfits.json` are kept unchanged (`origin: "dataset"`). PAKAI adds 126 combinations, built separately for men and women (`origin: "generated"`).

## Trends from TikTok and Instagram
Trends are facts read from the pages below on 26 December 2026. The looks are **PAKAI recreations** with similar garments (`origin: "recreation"`). No creator photo, video, name or caption is copied. Some trends listed here have no match in the dataset and are not shown.

| Source | Published | Trends |
|---|---|---|
| [The 10 Biggest TikTok Fashion Trends of 2026](https://trendalytics.co/trend-insights/the-10-biggest-tiktok-fashion-trends-of-2026), The FashionTech Edit on Trendalytics | Not shown | Office siren, Dark academia, Blokette, 90s grunge, Clean neutrals, Gorpcore, Coastal cowgirl, Soft pastel |
| [The 7 Biggest TikTok Fashion Trends of 2026](https://www.whowhatwear.com/fashion/trends/tiktok-fashion-trends-2026), Who What Wear | 11 Dec 2025 | Layered tops, Statement cap |
| [How to wear a suede jacket, autumn 2026](https://www.whowhatwear.com/fashion/outfit-ideas/how-to-wear-a-suede-jacket-autumn-2026), Who What Wear | 30 Aug 2026 | 90s skirt and roll-neck. The article credits Instagram photos but does not call the look viral |
| [Khiban jadi trend hijab baharu](https://www.mingguanwanita.my/khiban-trend-hijab-baharu-hijabi-moden/), Mingguan Wanita | 15 Jun 2026 | Khiban street layers. |
| [TikTok trends of December 2026](https://virlo.ai/trends/2026-12), Virlo | Updated 25 Dec 2026 | Wearing vs styling (1,734 videos and 1,106 creators, as stated by Virlo) |

This is a dated list, not a live feed. To update it, read new sources and edit `app/catalog/trends.mjs`.

## Model photos
`models/male-hd.png` and `models/female-hd.png` were generated with Canva's image tool on 26 December 2026 from the fictional models in the PAKAI prototype. They match only the clothes shown in them.
