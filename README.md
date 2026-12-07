# Pixfect

Get pixel-perfect pixel art from imperfect, messy, or inconsistent AI-generated pixel art.

![Title screen](docs/screenshot-title.png)

Pixfect is an offline desktop app (Windows, macOS, Linux) built with Electron and styled like a
retro arcade screen. AI generators produce images that only *look* like pixel art: uneven blocks
that drift off a grid, blurry edges, compression noise and dozens of near-identical shades.
Pixfect turns them into true pixel art — one solid color per logical pixel, on a regular grid,
with a clean palette, at native resolution.

![Workspace](docs/screenshot-workspace.png)

The [user guide](#user-guide) below explains every screen and option
([version française](docs/guide-utilisateur.md)).

## Features

- **One-click cleanup** — detects the hidden pixel grid (non-integer and drifting sizes too),
  rebuilds one color per cell (the dominant color, never a blended average), merges noisy
  shades into a palette and removes stray pixels. Confidence is shown as hearts.
- **Folder scan** — SCAN DIR finds the images that need repair in a folder and its subfolders, says
  why, and opens the one you select.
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

## User guide

Pixfect turns "pixel-art-looking" images made by an AI (blurry pixels of uneven sizes, bleeding
colors) into true pixel art: one logical pixel = one pixel, one solid color per cell, a reduced
palette. This guide describes every screen and option, in the order they appear.

### 1. Navigation

The whole interface is made of **arcade-style menus**.

| Action | Keyboard | Mouse |
|--------|----------|-------|
| Next / previous option on a row | `←` / `→` | — |
| Change menu row | `↑` / `↓` | — |
| Activate an option | `Enter` or `Space` | click |
| Change a `◀ value ▶` | `←` / `→` while it has focus | click `◀` or `▶` |

- The orange **◀** arrow to the right of an option marks the focused or selected option.
- A greyed-out option is unavailable for now (for example EXPORT while processing is not
  finished).
- **Drag and drop**: drop an image file anywhere on the window, at any time. `DROP TO LOAD`
  shows while hovering. The dropped image replaces the current one. This also works for an image
  dragged from a browser or a sandboxed app (Flatpak, Wayland portal), even with no file on disk.

### 2. Title screen

![Title screen](docs/screenshot-title.png)

At the top, `PIXFECT V1` and `NO IMAGE`: no image is loaded, the hearts are empty.

| Option | Effect |
|--------|--------|
| **OPEN** | Opens an image (PNG, JPEG or WEBP). |
| **SCAN DIR** | Asks for a folder and lists the images that should be repaired, subfolders included (see below). |
| **SET** | Opens several images at once to process them as a **set** (see §6). With a single file chosen, it works like OPEN. |
| **PASTE** | Pastes the image from the clipboard. It is named `pasted-1.png`, `pasted-2.png`… If the clipboard holds no image: `EMPTY / NO IMAGE IN CLIPBOARD`. |
| **ABOUT** (bottom-right corner) | Shows the app version and author. Close it with **OK** or `Esc`. |

`LOADING...` blinks while loading.

#### SCAN DIR: find the images to repair

Choose a folder: Pixfect checks every image in it and in its subfolders (except hidden ones and
`node_modules`), without modifying any file. The window lists the images to repair, with the reason:

| Reason | Meaning |
|--------|---------|
| `MIXED COLORS` | Several colors inside one logical pixel (blur, noise, compression). |
| `UNEVEN PIXELS` | Logical pixels of different sizes. |
| `SEMI-TRANSPARENT` | Partly transparent pixels. |

- Select an image to open it. **CLOSE** in the workspace then returns to the list.
- **STOP** ends a long scan early: the images already found can be opened.
- Below the list, `UNCERTAIN` counts images without a reliable pixel grid (photos, illustrations,
  very damaged pixel art) and `UNREADABLE` those Pixfect cannot open.

#### Accepted files

| Constraint | Message when it is not met |
|------------|----------------------------|
| PNG, JPEG, WEBP formats | `UNSUPPORTED`: USE PNG, JPEG OR WEBP |
| Still image (no animation) | `ANIMATED FILE`, with a **LOAD AS SET** button to load the animation frames, exported separately, as a set instead |
| 50 MB maximum | `TOO LARGE`: MAX 50 MB |
| 4096 × 4096 pixels maximum | `TOO LARGE`: MAX 4096X4096 |
| Readable file | `CORRUPT FILE` |

The format is recognized from the file content, not its extension: a `.txt` renamed to `.png` is
refused. After an error the app stays usable: press **OK**.

### 3. Workspace

![Workspace](docs/screenshot-workspace.png)

As soon as an image is loaded, Pixfect detects its pixel grid and shows the result. Every
setting change reprocesses the image in under a second.

#### 3.1 Top bar (HUD)

| Item | Meaning |
|------|---------|
| `GRID 8.4PX` | Size of one logical pixel in the original image, in screen pixels. It may be fractional (AIs often produce 8.4 px instead of 8). When width and height differ: `8.4×9.0PX`. |
| `64×64` | Resolution of the result, in logical pixels. |
| `16 COLORS` | Number of colors in the result. |
| file name + size | Original file and its dimensions. `PROCESSING...` blinks while processing. |
| **RELOAD** (right of the file name) | Reads the image again from disk, for example after editing it in another app. Settings are kept. Only shown for an image opened or dropped from a file (not for pasted images or sets). |
| **CLOSE** | Closes the image and returns to the title screen, or to the SCAN DIR list if there is one. |
| **Hearts** (5) | **Confidence in the detected grid.** 5 full hearts: very reliable grid. 2 hearts or fewer: the blinking `LOW CONFIDENCE - ADJUST GRID` message suggests adjusting the grid by hand (§4.1). The **?** button next to it explains why: weak contrast at cell edges, cuts that do not match color changes, image that looks like a photo, or too many colors to trust a 1×1 grid, with the measured values and what to try. Low confidence is expected on a photo or an image that is not pixel art. |

#### 3.2 ORIGINAL and RESULT panes

- **ORIGINAL**: the source image.
- **RESULT**: the cleaned pixel art, at its true resolution (one logical pixel = one pixel).
- A **white and light grey checkerboard** under each image shows transparent areas.
- **Pan**: click and drag in a pane. The view recenters when the zoom changes.
- An empty pane shows `NO IMAGE`.

#### 3.3 View row

| Option | Effect |
|--------|--------|
| **ZOOM ◀ FIT ▶** | `FIT` scales the image to fill the pane. Otherwise an integer zoom from `1X` to `32X`, so pixels stay perfectly even. The same zoom applies to both panes. |
| **GRID: OFF / ON** | Overlays the grid on both panes: on ORIGINAL, the grid used to cut the pixels (check that lines fall between the "big pixels"); on RESULT, one cell per logical pixel. |
| **COMPARE: SIDE** | Both panes side by side. |
| **COMPARE: FLIP** | A single large pane. **SHOWING RESULT / SHOWING ORIGINAL** toggles between both images in the same place, to spot differences. |
| **COMPARE: DIFF** | A single **DIFF** pane showing what Pixfect changed. The original appears dimmed in grey; every pixel whose color changed is highlighted in **red**, brighter for larger changes (a removed background counts as a change). The title gives the share of changed pixels, for example `8.5% CHANGED`. Imperceptible differences (compression noise) are ignored. **GRID: ON** works in this view too. |

### 4. Settings

All settings apply immediately. **RESET** goes back to the defaults.

#### 4.1 GRID: the pixel grid

| Option | Effect |
|--------|--------|
| **AUTO** | Automatically detected grid (default). |
| **MANUAL** | Freezes the current grid so you can fix it by hand. Changing CELL or OFFSET switches to MANUAL automatically. |
| **CELL ◀ 8.4 ▶** | Size of one logical pixel in the original, from `1.0` to `64.0`, in steps of `0.1`. Increase it if the result has "doubled" pixels, decrease it if details are missing. |
| **OFFSET X ◀ ▶** / **Y ◀ ▶** | Grid shift (steps of `0.5`, always less than CELL). Fixes a grid of the right size that cuts pixels in half. Turn on **GRID: ON** to see the effect. |

Going back to **AUTO** discards manual corrections.

#### 4.2 PALETTE: colors

| Option | Effect |
|--------|--------|
| **COLORS ◀ 32 ▶** | Maximum number of colors of the automatic palette, from `2` to `256`. Pixfect first merges the near-identical shades produced by the AI, then reduces down to this number. Only active in AUTO mode. |
| **AUTO** | Palette computed from the image (default). |
| **PICO-8**, **DB16**, **DB32**, **ENDESGA 32**, **GAME BOY**, **1-BIT** | Preset palettes: each pixel takes the closest color of the chosen palette. |
| *(name of an imported palette)* | Appears after an IMPORT or a color edit. Lets you come back to it after trying another palette. |
| **IMPORT** | Loads your own palette (see below). An invalid file shows `BAD PALETTE` with the reason. |

**Palette formats accepted on import**

| Format | Content |
|--------|---------|
| `.hex` | One hexadecimal color per line (Lospec format), for example `ff9f1c`. |
| `.gpl` | GIMP / Aseprite palette. |
| `.png` | Every opaque pixel is a color. Duplicates are ignored. |

A palette can hold 1 to 256 colors.

#### 4.3 Swatches (below the settings)

The color squares show the palette **actually used** by the result.

- **Click a square** to open the `COLOR n` picker and replace it. Every pixel with that color
  takes the new one.
- An edited palette becomes a custom palette named **EDITED**. It appears in the PALETTE row and
  can be saved with SAVE PALETTE.
- Clicking the same square again closes the picker.

#### 4.4 BACKGROUND: background and cleanup

| Option | Effect |
|--------|--------|
| **OFF** | The background is kept as is (default). |
| **AUTO** | Makes transparent the background **connected to the image edges**, like a paint bucket started from the edges. Same-colored areas inside the sprite are kept. |
| **PICK** | Pick the background color with an eyedropper. The button shows `PICK... CLICK THE ORIGINAL`: click the background in the ORIGINAL pane. The button then shows the chosen color, for example `PICK #FFFFFF`. This color becomes transparent **everywhere** in the image, including holes in the sprite. Clicking PICK again while picking cancels it. |
| **STRAY CLEANUP: ON / OFF** | Removes stray pixels: an isolated pixel surrounded by a single color of which it is only a **slight shade** takes that color. High-contrast isolated pixels (eyes, highlights) and 1-pixel lines are kept. On by default. |

Transparency is always **binary**: a pixel is fully opaque or fully transparent, never
semi-transparent.

#### 4.5 Settings actions

| Option | Effect |
|--------|--------|
| **RESET** | Restores all defaults: AUTO grid, AUTO palette with 32 colors, background OFF, cleanup ON. The image stays loaded. |
| **SAVE PALETTE: HEX / GPL / PNG** | Saves the result's palette in the chosen format (`<image>-palette.hex`, `.gpl` or `.png`), to reuse it in Aseprite, GIMP, Lospec… or import it back into Pixfect. |

### 5. Export

| Option | Effect |
|--------|--------|
| **EXPORT 1X** | Saves the result at its true size: one logical pixel = one pixel. File `<image>-pixfect.png`. |
| **SCALE ◀ 8X ▶** | Upscale factor of the scaled export, from `1X` to `32X`. Pixfect remembers the last value used above 1X. |
| **EXPORT X8** | Saves the result upscaled without blur: each pixel becomes an 8 × 8 block of the same color. File `<image>-pixfect-x8.png`. |

The save window opens in the folder of the opened image (for a pasted image: the last folder used).
After saving, the `SAVED` box shows the file path. Exports are always PNG, with transparency if
a background was removed.

### 6. Image sets (SET)

A set is for sprites that must stay consistent with each other: animation frames, variants of a
character, a sliced tileset…

1. Choose **SET** on the title screen and select at least 2 images. Unreadable files are skipped
   and listed in the `SKIPPED` box.
2. A **SET n IMAGES** strip shows thumbnails of the results. Click a thumbnail to show it in the
   panes.
3. Settings apply **to every image of the set**:
   - the same pixel size (CELL) for all, with an offset detected for each image;
   - **one shared palette**, computed over the whole set or chosen among the preset or imported
     palettes.
4. Two buttons are added to the export row:
   - **EXPORT ALL**: choose a folder (the one of the first image is suggested), every image is saved
     there at 1X;
   - **EXPORT ALL X8**: same, at the SCALE factor.

   They stay greyed out until the whole set is processed. The `SAVED` box shows the number of
   files written.

### 7. Messages

| Title | Meaning |
|-------|---------|
| `SAVED` | File(s) saved, with the path or the number of files. |
| `UNSUPPORTED`, `TOO LARGE`, `CORRUPT FILE`, `ANIMATED FILE` | Image refused (see §2). |
| `NO IMAGES` | No file of the set could be loaded. |
| `SKIPPED` | Some files of the set were skipped. |
| `EMPTY` | The clipboard holds no image. |
| `BAD PALETTE` | The palette file is invalid. The reason is shown, for example the faulty line. |
| `LOW CONFIDENCE` | Opened with the **?** button: why the grid confidence is low (see §3.1). |
| `GAME OVER` | Unexpected error (cannot write, etc.). The message gives the cause. |

Every box closes with **OK**.

### 8. Privacy

Pixfect works **fully offline**: no image or data ever leaves your computer. Images stay in
memory and are never saved without an action from you. Only two settings are remembered between
sessions: the last export factor used and the **last folder opened**. The Open, Scan dir and
Import palette windows open directly in the last folder where you opened, dropped or saved a file.
The Save and Export all windows open in the folder of the opened image.

### 9. Quick tips

- **The result has doubled pixels or staircase lines**: turn on `GRID: ON`, then adjust
  **CELL**, then **OFFSET**.
- **Too many near-identical shades**: lower **COLORS** (8 to 16 is often enough).
- **White or plain background around the sprite**: `BACKGROUND: AUTO`. If background areas
  remain enclosed in the sprite, use **PICK** instead.
- **For a specific platform** (PICO-8, Game Boy): choose the matching preset palette.
- **To publish or share**: export at x4 or x8, since 1X pixel art images are tiny.
- **Many images to sort**: use **SCAN DIR** to list only those that need repair.
- **You edited the image in another app**: press **RELOAD** to process the new version with the
  same settings.

## Build from source

Requirements: Node.js 22+ and npm 10+.

```bash
npm ci
npx install-electron     # downloads the Electron binary (install scripts are disabled by default)
npm run dev              # start the app with hot reload
npm run dist             # build installers for the current OS into dist/
```

## Scan a directory from the command line

The SCAN DIR list is also available as text, from a source checkout:

```bash
npm run scan -- ~/my-sprites
npm run --silent scan -- ~/my-sprites > to-repair.txt   # only the list, one file per line
```

Subdirectories are included (except hidden ones and `node_modules`) and no file is modified. An
image is listed when its logical pixels contain several colors, have different sizes, or are
semi-transparent. Two other groups are shown separately: **uncertain** images, where no reliable
pixel grid was found (photos, illustrations, very damaged pixel art), and **unreadable** ones.
WebP and GIF files are not analyzed; they appear as unreadable.

## Development

| Command | Purpose |
|---------|---------|
| `npm run check` | Format check + lint + typecheck + unit/integration tests + coverage (CI gate) |
| `npm run scan -- <directory>` | List the images to repair in a directory (see above) |
| `npm run fixtures` | Generate the degraded benchmark set into `tests/fixtures/generated` |
| `npm run bench` | Grid-detection accuracy and pixel-match benchmark (SC-001/SC-002) |
| `npm run samples` | Regenerate the sample inputs in `tests/fixtures/samples` |
| `npm run test:e2e` | Build, then run the Playwright end-to-end suite against the real app |
| `npm run test:visual:update` | Refresh the visual-regression baselines |
| `PIXFECT_PACKAGED=1 npx playwright test tests/e2e/packaged.spec.ts` | Smoke-test `dist/linux-unpacked` |

Architecture: `src/core` is a framework-free processing library (see `src/core/README.md`),
`src/cli` holds the command line scan, `src/main` and `src/preload` are the Electron shell,
`src/renderer` is the React UI. Design documents live in `specs/001-pixel-art-cleanup/`; project
rules in `.specify/memory/constitution.md`.

## Credits

Font: Press Start 2P by CodeMan38 (SIL Open Font License, bundled in
`src/renderer/assets/fonts/`). Preset palettes: see `src/core/palette/presets/LICENSES.md`.

## License

[GNU GPL v3.0](LICENSE). Bundled third-party assets keep their own licenses (see Credits).
