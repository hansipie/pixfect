# Pixfect

Get pixel-perfect pixel art from imperfect, messy, or inconsistent AI-generated pixel art.

![Title screen](docs/screenshot-title.png)

Pixfect is an offline desktop app (Windows, macOS, Linux) built with Electron and styled like a
retro arcade screen. AI generators produce images that only *look* like pixel art: uneven blocks
that drift off a grid, blurry edges, compression noise and dozens of near-identical shades.
Pixfect turns them into true pixel art — one solid color per logical pixel, on a regular grid,
with a clean palette, at native resolution.

![Workspace](docs/screenshot-workspace.png)

**User guide (French):** [docs/guide-utilisateur.md](docs/guide-utilisateur.md) explains every screen and option.

## Features

- **One-click cleanup** — detects the hidden pixel grid (non-integer and drifting sizes too),
  rebuilds one color per cell (the dominant color, never a blended average), merges noisy
  shades into a palette and removes stray pixels. Confidence is shown as hearts.
- **Exports** — native resolution PNG, or any integer upscale (×1–×32) with perfectly sharp blocks.
- **Tuning** — manual grid size and offset with a grid overlay, color count, preset palettes
  (PICO-8, DB16, DB32, ENDESGA 32, Game Boy, 1-bit), palette import/export (`.hex`, `.gpl`,
  `.png`), editable swatches, background removal (auto or eyedropper) with binary transparency.
- **Image sets** — process several frames or assets together with one grid size and one shared
  palette, then export them all at once. Animated files are refused with an offer to load their
  frames as a set.
- **Private and offline** — images never leave your computer; the app makes no network requests.
- **Keyboard first** — every control is an arcade menu item: arrows move the `◀` cursor,
  Enter selects, Left/Right change values.

## Installation

Download the installer for your system from the
[latest release](https://github.com/hansipie/pixfect/releases/latest).

| System | File | How to install |
|--------|------|----------------|
| Windows (x64) | `Pixfect.Setup.<version>.exe` | Run the installer. |
| macOS, Apple Silicon (M1 and later) | `Pixfect-<version>-arm64.dmg` | Open the `.dmg` and drag Pixfect into Applications. |
| macOS, Intel | `Pixfect-<version>.dmg` | Same as above. |
| Linux, any distribution | `Pixfect-<version>.AppImage` | `chmod +x Pixfect-*.AppImage`, then run it. No installation needed. |
| Debian, Ubuntu and derivatives | `pixfect_<version>_amd64.deb` | `sudo apt install ./pixfect_*_amd64.deb` |

The Windows and macOS builds are not code-signed yet, so the system warns on first launch:

- **Windows** — SmartScreen shows "Windows protected your PC": click **More info**, then
  **Run anyway**.
- **macOS** — Gatekeeper says the app "is damaged" or "cannot be verified". After moving it to
  Applications, run once in a terminal:

  ```bash
  xattr -cr /Applications/Pixfect.app
  ```

## Build from source

Requirements: Node.js 22+ and npm 10+.

```bash
npm ci
npx install-electron     # downloads the Electron binary (install scripts are disabled by default)
npm run dev              # start the app with hot reload
npm run dist             # build installers for the current OS into dist/
```

## Development

| Command | Purpose |
|---------|---------|
| `npm run check` | Format check + lint + typecheck + unit/integration tests + coverage (CI gate) |
| `npm run fixtures` | Generate the degraded benchmark set into `tests/fixtures/generated` |
| `npm run bench` | Grid-detection accuracy and pixel-match benchmark (SC-001/SC-002) |
| `npm run samples` | Regenerate the sample inputs in `tests/fixtures/samples` |
| `npm run test:e2e` | Build, then run the Playwright end-to-end suite against the real app |
| `npm run test:visual:update` | Refresh the visual-regression baselines |
| `PIXFECT_PACKAGED=1 npx playwright test tests/e2e/packaged.spec.ts` | Smoke-test `dist/linux-unpacked` |

Architecture: `src/core` is a framework-free processing library (see `src/core/README.md`),
`src/main` and `src/preload` are the Electron shell, `src/renderer` is the React UI. Design
documents live in `specs/001-pixel-art-cleanup/`; project rules in `.specify/memory/constitution.md`.

## Credits

Font: Press Start 2P by CodeMan38 (SIL Open Font License, bundled in
`src/renderer/assets/fonts/`). Preset palettes: see `src/core/palette/presets/LICENSES.md`.

## License

[MIT](LICENSE). Bundled third-party assets keep their own licenses (see Credits).
