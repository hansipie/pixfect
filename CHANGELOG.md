# Changelog

All notable changes to this project are documented here. This project follows
[Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-11-25

### Added

- Automatic pixel-grid detection for AI-generated pixel art, including non-integer, offset and
  drifting grids, with a confidence score (hearts) and a low-confidence hint.
- Resampling to one dominant color per logical pixel; automatic palette (exact colors, noise
  merging, seeded k-means in Oklab); stray-pixel cleanup that keeps eyes, highlights and lines.
- Clean pixel-art input (native or integer-upscaled) is returned unchanged.
- Export at native resolution and integer upscales ×1–×32 (nearest neighbor only).
- Manual grid, color count, preset palettes, palette import/export (.hex/.gpl/.png), editable
  swatches, background removal (auto flood fill or eyedropper) with binary alpha, grid overlay,
  reset.
- Image sets with a shared cell size and palette, EXPORT ALL, and "load frames as a set" for
  animated files.
- Retro arcade CRT interface, keyboard navigation, reduced-motion support.
- Offline Electron shell: sandboxed renderer, strict CSP, all remote requests blocked.
