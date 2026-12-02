# Data Model: Pixel-Perfect Cleanup of AI-Generated Pixel Art

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

All entities live in memory for the duration of a session (FR-023). Nothing is persisted
except files the user explicitly exports, plus UI preferences (last folder used in a file dialog, zoom default, last export
factor) stored locally by the app.

## RgbaImage (value type, core)

| Field | Type | Rules |
|-------|------|-------|
| width | integer | 1 ≤ width ≤ 4096 |
| height | integer | 1 ≤ height ≤ 4096 |
| data | Uint8ClampedArray | length = width × height × 4 |

## SourceImage

| Field | Type | Rules |
|-------|------|-------|
| id | string (UUID) | unique per session |
| fileName | string | original name, or `pasted-<n>.png` for clipboard |
| format | `png` \| `jpeg` \| `webp` | animated variants rejected (FR-025) |
| byteSize | integer | ≤ 50 MB |
| pixels | RgbaImage | decoded source |

## PixelGrid

| Field | Type | Rules |
|-------|------|-------|
| cellWidth, cellHeight | number | 1.0 ≤ value ≤ 64.0, may be non-integer |
| offsetX, offsetY | number | 0 ≤ offset < cell size |
| cutsX, cutsY | number[] | strictly increasing source-pixel positions; derived from cell size/offset, refined for drift |
| confidence | number | 0.0–1.0; < 0.5 is flagged "low" (FR-004) |
| source | `auto` \| `manual` | `manual` after any user override (FR-006) |
| logicalWidth, logicalHeight | integer | = cuts count − 1; ≥ 1 |

## Color & Palette

- **Color**: `{ r, g, b }` 0–255 integers (alpha handled separately; transparency is a
  flag, not a palette entry).
- **Palette**

| Field | Type | Rules |
|-------|------|-------|
| id | string | `auto`, `preset:<name>`, or `imported:<fileName>` |
| name | string | display name |
| kind | `auto` \| `preset` \| `imported` | |
| colors | Color[] | 1 ≤ length ≤ 256, no duplicates |
| maxColors | integer | 2–256 (FR-008); only constrains `auto` |
| locked | boolean | true for preset/imported; user edits create an `imported`-like copy |
| matchColors | Color[] (optional) | same length as `colors`; set on edited palettes so pixels keep following the swatch they belonged to (matched against `matchColors`, output as `colors`) |

## ProcessingSettings

| Field | Type | Default | Rules |
|-------|------|---------|-------|
| grid | PixelGrid override or `null` | `null` (auto) | |
| paletteMode | `auto` \| `preset` \| `imported` | `auto` | |
| paletteRef | Palette id | `auto` | must exist |
| maxColors | integer | 32 | 2–256 |
| mergeThreshold | number | 0.04 | ΔE_OK, 0.0–0.2 |
| edgeMargin | number | 0.2 | fraction of cell, 0.0–0.45 |
| background | `off` \| `auto` \| `{ pick: Color }` | `off` | |
| backgroundTolerance | number | 0.05 | ΔE_OK |
| removeStrayPixels | boolean | `true` | FR-013 |
| exportScale | integer | 1 | 1–32 (FR-018) |

`reset()` restores all defaults and the auto-detected grid (FR-017).

## ResultImage

| Field | Type | Rules |
|-------|------|-------|
| sourceId | SourceImage id | |
| grid | PixelGrid | grid actually used |
| palette | Palette | palette actually used |
| pixels | RgbaImage | logicalWidth × logicalHeight; every RGB in `palette.colors`; alpha ∈ {0, 255} (FR-012, FR-020) |
| stats | `{ colorCount, transparentCount, strayRemoved }` | for header display |

## ImageSet (P3)

| Field | Type | Rules |
|-------|------|-------|
| id | string | |
| members | SourceImage[] | ≥ 2 |
| sharedSettings | ProcessingSettings | grid cell *size* shared; offset auto per image |
| sharedPalette | Palette | applied to all members (FR-021) |
| results | Map<SourceImage id, ResultImage> | |

## Processing job state (renderer ↔ worker)

```text
idle ──open──▶ decoding ──ok──▶ detecting ──▶ resampling ──▶ quantizing ──▶ cleaning ──▶ ready
   ▲              │ error                                                                 │
   │              ▼                                                                       │
   └──────── error (message shown) ◀───────────────────────── setting changed ───────────┘
                                                  (restart from first affected stage)
```

Stage invalidation: grid change → resampling onward; palette/maxColors change → quantizing
onward; background/stray change → cleaning only. Each job carries a monotonically increasing
`jobId`; results of stale jobs are discarded.

## Relationships

```text
SourceImage 1 ── 1 ProcessingSettings ── 1 ResultImage
     │                                       │
     └─ * ∈ ImageSet ── 1 sharedPalette ─────┘
ResultImage → PixelGrid (1), Palette (1)
```
