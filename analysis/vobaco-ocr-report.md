# Vobaca image identification audit

Generated: 2026-07-13

## Outcome

- Source directory was treated as read-only.
- 402 WebP files were inventoried.
- SHA-256 exact deduplication produced 385 unique images and 17 aliases.
- All 385 unique images were matched to distinct official catalogue images.
- The official catalogue cache contains 521 complete records.
- 378 matches passed the conservative high-confidence threshold automatically.
- 7 matches were medium algorithmic confidence because their local render differs more from the current official image. All seven had very large candidate margins and were manually verified from the printed footer card number and printed name.
- No unresolved, unmatched, or conflicting image remains.

Local matched-card categories are 310 `CHARACTER` and 75 `EVENT`. The median fine-image RMSE is 0.003295, the 95th percentile is 0.004017, and the maximum is 0.048689.

Representative full-record checks:

| Local file | Official image | Category | RMSE | Margin |
| --- | --- | --- | ---: | ---: |
| `00571c9afd004b78ab76b07e7da7d961.webp` | `HV-P03-081-R` | EVENT | 0.003064 | 0.249338 |
| `4eb6ecf2d167414cb2ce54cd1e602c57.webp` | `HV-D02-004-D` | CHARACTER | 0.003732 | 0.224481 |
| `81601c08d5574ca6876f6fc9263e55f0.webp` | `HV-P03-013-N` | CHARACTER | 0.003285 | 0.257640 |
| `cccb39d5825542bd92a07ae156b2bfaa.webp` | `HV-P01-093-R` | EVENT | 0.003539 | 0.247913 |

For each sample, the printed name/type/stats or event layout observed in the image agrees with the joined official record. The full Japanese skill and annotation are taken verbatim from the official structured fields.

## Why catalogue matching was used instead of Japanese OCR

The local machine has Pillow and NumPy, but no Tesseract, EasyOCR, PaddleOCR, OpenCV, ONNX Runtime, or local vision-language model. Windows OCR is installed only for `en-US`; a `ja-JP` recognizer cannot be created. In trials it could recover portions of a footer code and the Latin card type, but not the Japanese name or effect reliably.

The Takara Tomy endpoint publishes the Japanese name, category, stats, position, affiliation, skill, annotation, color, product, and a reference image for each card. Matching the complete local image to that reference avoids transcription errors and preserves the official text exactly. OCR/manual vision is therefore reserved for validation and review, not used as the accepted source of Japanese card text.

## Matching pipeline

1. Hash every local WebP and group exact duplicates by SHA-256. A canonical filename is selected while every duplicate filename is retained in `aliases`.
2. Composite alpha onto white before comparison so the semi-transparent edge pixels do not bias the match.
3. Download the 521 official reference images and retain compact NumPy feature caches, not a second full image collection.
4. Shortlist candidates with a 16 x 22 grayscale fingerprint and matrix RMSE.
5. Rank the top ten candidates with a 64 x 89 RGB fingerprint.
6. Record best RMSE, second RMSE, margin, score, and the five nearest official candidates.
7. Flag medium/review results and collisions. Manual review decisions are stored separately and applied only when both SHA-256 and official key still match, preventing stale overrides.

Algorithmic thresholds:

- High: best RMSE <= 0.035 and margin >= 0.060.
- Medium: best RMSE <= 0.070 and margin >= 0.030.
- Review: anything else, or multiple different local SHA values mapped to one official image.

## Manually verified medium-confidence images

| Local file | Official image | Printed name | Verification |
| --- | --- | --- | --- |
| `8201ab240f8a4b44959cad7ed0c1c590.webp` | `HV-P02-038-I` | 二口 堅治 | Footer number and printed name match |
| `9bf4280db13d41b0b43e987f83108f56.webp` | `HV-P02-046-I` | 牛島 若利 | Footer number and printed name match |
| `ae1d2f37d92e40b09c51ab92768266a5.webp` | `HV-P02-016-I` | 宮 侑 | Footer number and printed name match |
| `aee46460249f4324a9550b01d48cd3ac.webp` | `HV-P02-003-I` | 月島 蛍 | Footer number and printed name match |
| `c5e98b5630f144478545911efe2437cb.webp` | `HV-P02-004-I` | 山口 忠 | Footer number and printed name match |
| `ce066be486f342e7ac0407583fc9c76c.webp` | `HV-P02-036-I` | 青根 高伸 | Footer number and printed name match |
| `d1e1baa0d17e4c6295ff449d5b176ef0.webp` | `HV-P02-020-I` | 宮 治 | Footer number and printed name match |

The manual decisions are in `analysis/vobaco-ocr/manual-verifications.json`. They resolve the active review queue without erasing the original medium-confidence measurements. The seven records remain in `analysis/unmatched-or-low-confidence.json` as an audit trail, each with `review_resolution: manual_verified`.

## Outputs

- `analysis/official-cards.json`: cached official endpoint data, 521 records.
- `analysis/official-local-map.json`: all 385 unique local images, aliases, match evidence, and requested official fields.
- `analysis/unmatched-or-low-confidence.json`: the seven conservative medium-confidence results, all manually resolved.
- `analysis/vobaco-ocr/summary.json`: counts, thresholds, and verification summary.
- `analysis/vobaco-ocr/review-queue.json`: unresolved queue; count is zero.
- `analysis/vobaco-ocr/matches.csv`: detailed matching evidence.
- `analysis/vobaco-ocr/local-inventory.json`: SHA and alias inventory.

## Reproduction

Initial online run:

```powershell
python scripts\vobaco-ocr.py --workers 8
```

Rebuild the game catalog and reports from the cached audit and translations:

```powershell
python scripts\build-vobaco-catalog.py --offline
```

The OCR audit script writes only under `analysis/` by default and never modifies source card images. The catalog builder copies verified images into `public/cards/vobaco/` using card number and printed name.
