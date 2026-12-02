# Contract: UI & Visual Design (Retro Arcade CRT)

Derived from the user's reference image (arcade "START / ARE YOU READY? / YES◀ NO" screen).
The **style** is reproduced with our own CSS and assets; the reference stock image is not
shipped. All assets are local (offline).

## Design tokens (`src/renderer/styles/tokens.css`)

| Token | Value (approx.) | Use |
|-------|-----------------|-----|
| `--bezel` | `#4B4E9A` | outer window / CRT frame |
| `--bezel-shadow` | `#34366F` | inner frame bevel |
| `--screen` | `#3A2340` | main content background |
| `--screen-grid` | `#4E3557` | 1px grid lines, every 64px |
| `--accent` | `#FF9F1C` | primary: titles, selection arrow, hearts |
| `--accent-deep` | `#F26B0F` | bottom half of title gradient / pressed |
| `--text` | `#F3E6C8` | labels, menu items |
| `--text-dim` | `#B8A7B8` | hints, disabled |
| `--danger` | `#FF5A5F` | errors |
| `--radius-screen-x` / `--radius-screen-y` | `64px` / `80px` | elliptical screen corners (bulged tube) |
| `--crt-glow` | `rgba(255,236,214,0.09)` | faint glow at the center of the curved glass |
| `--crt-vignette` | `rgba(6,0,10,0.8)` | darkening toward the rim of the curved glass |
| `--checker-light` / `--checker-dark` | `#FFFFFF` / `#E6E6E6` | 8px transparency checkerboard under images |
| `--font-pixel` | `"Press Start 2P", monospace` | all UI text (bundled, OFL) |
| `--step` | `8px` | spacing unit (multiples only) |

The screen looks **bulged like a CRT tube**: an overlay (`.crt__curve`) darkens the rim and adds a
faint central glow. It is purely visual (no pointer events, no geometric distortion), so pixel
canvases stay exact. There is no diagonal glass reflection.

Title text uses a two-stop vertical orange gradient (`--accent` → `--accent-deep`) with a
1-step darker pixel drop shadow, like "START" in the reference. All text is uppercase.
Icons (hearts, arrow, folder, palette) are 1-bit/2-color pixel SVGs drawn on an 8×8 or
16×16 grid with `shape-rendering: crispEdges`.

## Screens

### 1. Title / empty state (mirrors the reference)

```text
┌─ bezel ──────────────────────────────────────────────┐
│ ╭─ screen (grid) ──────────────────────────────────╮ │
│ │ PIXFECT v1                        ♡ ♡ ♡ ♡ ♡      │ │
│ │ NO IMAGE                                          │ │
│ │                 P I X F E C T  (orange gradient)  │ │
│ │           DROP AN IMAGE TO START                  │ │
│ │           OPEN◀      PASTE      SET               │ │
│ ╰───────────────────────────────────────────────────╯ │
└───────────────────────────────────────────────────────┘
```

### 2. Workspace (after an image is loaded)

```text
│ GRID 8.4PX  64×64  16 COLORS            ♥ ♥ ♥ ♥ ♡   │  ← header (HI-SCORE slot / hearts)
│ KNIGHT.PNG 512×512  CLOSE                             │  ← file name + CLOSE
│ ┌ ORIGINAL ───────────┐  ┌ RESULT ─────────────┐     │
│ │ (grid overlay opt.) │  │  crisp pixels       │     │
│ └─────────────────────┘  └─────────────────────┘     │
│ ZOOM ◀ 8X ▶   GRID◀ ON   COMPARE: SIDE◀ FLIP DIFF   │
│ ── SETTINGS ──────────────────────────────────────── │
│ CELL ◀ 8.4 ▶  OFFSET X ◀ 2 ▶  Y ◀ 1 ▶                │
│ COLORS ◀ 16 ▶  PALETTE: AUTO◀ PICO-8 DB32 IMPORT     │
│ BACKGROUND: OFF  AUTO◀  PICK   STRAY CLEANUP: ON◀    │
│ ■■■■■■■■■■■■■■■■ (palette swatches)                   │
│ EXPORT◀   EXPORT X ◀ 8 ▶   SAVE PALETTE   RESET       │
```

- **Hearts** = grid confidence: `round(confidence × 5)` filled hearts. ≤ 2 hearts shows a
  blinking hint `LOW CONFIDENCE - ADJUST GRID` (FR-004).
- **Header stats** replace "HI-SCORE": grid size, logical resolution, color count.
- **COMPARE: DIFF** shows one pane: the original as dimmed grayscale, with every source pixel whose
  color changed (Oklab ΔE ≥ 0.04, or opaque ↔ transparent) in red, brighter for bigger changes;
  the title shows the share of changed pixels (`core/compare/diff.ts`).

### 3. Dialogs (errors, confirmations)

Centered panel in screen style with an orange title and a `YES◀  NO` / `OK◀` menu, exactly
like the reference's prompt. Example: `ANIMATED FILE` / `LOAD FRAMES AS A SET?` / `OK◀`.

## Interaction rules

- Every control is a **menu item**: arrow keys move focus, the `◀` arrow marks the focused
  item, Enter activates, `◀ value ▶` items change with Left/Right. Mouse/click works too.
- Focus ring = the arrow + `--accent` text color; never rely on color alone (arrow present).
- Minimum text size 12px at 1× display scale; contrast `--text` on `--screen` ≥ 7:1.
- Canvases use `image-rendering: pixelated`; zoom is integer-only except "FIT".
- Window minimum size 1024×700; the CRT frame scales, the 8px spacing grid is preserved.
- Motion: subtle selection-arrow blink (500ms) disabled under `prefers-reduced-motion`.

## Testability

Each screen and dialog has a `data-testid`; Playwright E2E and component tests assert on
them. Visual regression snapshots of the three screens are part of the E2E suite.
