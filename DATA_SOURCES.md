# Data sources

First full import: 26 December 2026 (Malaysia time). Counts come from `app/public/catalog/catalog.json`.

| Count | Value |
|---|---|
| Unique garments | 425 |
| Valid images | 425 (plus 425 thumbnails) |
| Tops / bottoms / outerwear / shoes / accessories | 130 / 97 / 52 / 70 / 76 |
| Outfits provided by a source | 0 |
| PAKAI-generated outfits | 125 |
| Trend looks recreated with these garments | 78 looks for 13 trends |

## Clothing photos

### Clothing Dataset (279 garments: tops, bottoms, outerwear)
- **Source:** https://github.com/alexeygrigorev/clothing-dataset
- **Version:** commit `7ed86a9cc56763b6acb35e41cb35184e43a5d218`
- **License:** CC0 1.0 (public domain), https://github.com/alexeygrigorev/clothing-dataset/blob/master/LICENSE. The README allows any use, including commercial. Contributors sent in the photos for the dataset.
- **Attribution (not required, given with thanks):** Alexey Grigorev and the contributors of the Clothing Dataset
- **Size at source:** 5,403 records. 3,711 adult records in the categories we use.
- **Original fields:** image ID, sender ID, category, children's flag. There are no names, colors or styles.

### Amazon Berkeley Objects, ABO (146 items: shoes and accessories)
- **Source:** https://amazon-berkeley-objects.s3.amazonaws.com/index.html
- **Version:** listing fingerprint `e288a3e706dcf72a` (16 metadata files)
- **License:** CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. The README and license file in the dataset bucket, read on 26 December 2026, cover the images. Some older pages about ABO still say CC BY-NC 4.0. PAKAI follows the license shipped with the data.
- **Required credit:** Images and data: Amazon.com. Dataset: Matthieu Guillaumin, Thomas Dideriksen, Kenan Deng, Himanshu Arora (Amazon.com), Jasmine Collins and Jitendra Malik (UC Berkeley).
- **Size at source:** 147,702 listings. 7,976 candidates remain after our filters.

**The app must show the ABO credit and license link to its users.** `catalog.json` carries both under `sources`.

### Changes made
Backgrounds removed, trimmed, resized to at most 640 px and saved as WebP. The clothing itself is not altered.

### Restrictions that remain
- These licenses cover photographs. Small brand marks visible on some items stay the property of their owners. Items with large logos, slogans or characters are rejected.
- An ABO record is not a live offer. The catalog holds no price, stock or shop link.
- The Clothing Dataset photos are about 400 px wide. The higher-resolution copy needs a Kaggle login, so it was not used.

## What is original and what is inferred
Every garment stores its source ID, original fields, link and import time. Name, subtype, color name, audience, styles, occasions, weather, footwear type and fit are **inferred by Gemini** (`gemini-3.5-flash-lite`) and listed under `inferred`. The color value is measured from the photo. Material comes from ABO when it states one and is otherwise inferred. Unknown values stay empty. Expect some wrong labels: a visual check of the full first import removed 12 items, listed in `app/catalog/config.mjs`.

Background removal uses the IS-Net model (Apache 2.0, https://github.com/xuebinqin/DIS), run on this computer.

## Outfits
No openly licensed source of complete outfits with reusable photos was found, so the 125 outfits are **PAKAI-generated combinations** of real imported garments, based on color, style, occasion and audience. They carry `origin: "generated"`.

## Trends from TikTok and Instagram
Trends are facts read from the pages below on 26 December 2026. The looks are **PAKAI recreations** with similar garments (`origin: "recreation"`). No creator photo, video, name or caption is copied.

| Source | Published | Trends |
|---|---|---|
| [The 10 Biggest TikTok Fashion Trends of 2026](https://trendalytics.co/trend-insights/the-10-biggest-tiktok-fashion-trends-of-2026), The FashionTech Edit on Trendalytics | Not shown | Office siren, Dark academia, Blokette, 90s grunge, Clean neutrals, Gorpcore, Coastal cowgirl, Soft pastel |
| [The 7 Biggest TikTok Fashion Trends of 2026](https://www.whowhatwear.com/fashion/trends/tiktok-fashion-trends-2026), Who What Wear | 11 Dec 2025 | Layered tops, Statement cap |
| [How to wear a suede jacket, autumn 2026](https://www.whowhatwear.com/fashion/outfit-ideas/how-to-wear-a-suede-jacket-autumn-2026), Who What Wear | 30 Aug 2026 | 90s skirt and roll-neck. The article credits Instagram photos but does not call the look viral |
| [Khiban jadi trend hijab baharu](https://www.mingguanwanita.my/khiban-trend-hijab-baharu-hijabi-moden/), Mingguan Wanita | 15 Jun 2026 | Khiban street layers. The catalog has no khiban or hijab, so only the clothing is recreated |
| [TikTok trends of December 2026](https://virlo.ai/trends/2026-12), Virlo | Updated 25 Dec 2026 | Wearing vs styling (1,734 videos and 1,106 creators, as stated by Virlo) |

This is a dated list, not a live feed. TikTok and Instagram offer no open feed of viral outfits that we may reuse. To update it, read new sources and edit `app/catalog/trends.mjs`.

## Sources considered and not used
| Source | Reason |
|---|---|
| Fashion Product Images (Kaggle and Hugging Face copies) | Marked MIT, but the images come from the Myntra shop and no image permission is shown |
| Atlas (Hugging Face and GitHub) | The MIT license covers code. The images were scraped from shops |
| Polyvore outfit sets | No license for the images found. The site has closed |
| FashionStylist (2026) | The paper is under a non-commercial license, and no open image license was found |
| TikTok and Instagram posts | The creators own them |

## Model photos
`models/male-hd.png` and `models/female-hd.png` were generated with Canva's image tool on 26 December 2026 from the fictional models in the PAKAI prototype. They match only the clothes shown in them.

## Refresh
See README.md. The monthly job in `.github/workflows/catalog-refresh.yml` is configured and **off**.
