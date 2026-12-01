# Kanji Morphology

Extract print-level morphological features from the kanji 郎 on trading cards.

## Input → Output

- **Input:** aligned 1200×1200 image (from [kanji-align](https://github.com/axiemaid/kanji-align))
- **Output:** morphology fingerprint (Hu moments, stroke width, ink density, NCC similarity)

## Why

The kanji is printed with solid ink — not halftone. Its physical appearance depends on press conditions (plate wear, ink spread, pressure, paper absorption) that are stable within a print run but differ between print runs.

## Features Extracted

| Feature | What it measures | Capture-independent? |
|---|---|---|
| **Hu Moments** | Shape of the kanji outline (invariant to translation, rotation, scale) | ✅ Yes — geometric property |
| **Stroke Width** | Median ink stroke width via distance transform | ✅ Yes — plate geometry |
| **Aspect Ratio** | Width/height of kanji bounding box | ✅ Yes — plate geometry |
| **Density** | Fraction of ink pixels in bounding box | Mostly — affected by threshold |
| **Ink Uniformity** | Coefficient of variation of ink intensity | Mostly — affected by lighting |
| **NCC** | Normalized cross-correlation between two kanji crops | ✅ Yes — normalized for brightness/contrast |

## Comparison

Two images are compared by:

1. **NCC** (normalized cross-correlation) of the kanji crops — measures overall similarity. Same card: 0.79–0.97. Different card: 0.50–0.64.
2. **Hu distance** — Euclidean distance between Hu moment vectors. Captures shape differences.

## Test Results

6 photos of 2 cards (same artwork, different print runs):

| Pair | NCC | Label |
|---|---|---|
| 1a vs 1b | 0.966 | same card |
| 1a vs 1c | 0.888 | same card |
| 1b vs 1c | 0.887 | same card |
| 2a vs 2b | 0.832 | same card |
| 2a vs 2c | 0.788 | same card |
| 2b vs 2c | 0.849 | same card |
| 1a vs 2a | 0.628 | different card |
| 1a vs 2b | 0.514 | different card |
| 1c vs 2b | 0.498 | different card |

- **Same card:** 0.788 – 0.966
- **Different card:** 0.498 – 0.637
- **Gap:** 0.151 — clean separation

## Usage

```python
from morph import extract_morphology, compare_morphology
feat_a = extract_morphology(aligned_img_a)
feat_b = extract_morphology(aligned_img_b)
cmp = compare_morphology(feat_a, feat_b)
print(cmp['ncc'])  # 0.97 = same card, 0.55 = different card
```

```bash
python3 morph.py aligned.png --output morph.json
```

## Dashboard

```bash
npm install && node server.cjs
# → http://localhost:3067
```

Drop aligned images, see features + pairwise comparison.

## Dependencies

- Python 3, OpenCV (with ximgproc for thinning, optional), NumPy
- Node.js + Express (for dashboard only)

## License

MIT
