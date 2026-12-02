# Feature Specification: Pixel-Perfect Cleanup of AI-Generated Pixel Art

**Feature Branch**: `001-pixel-art-cleanup`

**Created**: 2026-11-25

**Status**: Draft

**Input**: User description: "Build an application to Get pixel-perfect pixel art from imperfect, messy, or inconsistent AI-generated pixel art."

## User Scenarios & Testing *(mandatory)*

AI image generators produce images that *look* like pixel art but are not: the "pixels" are
blocks of uneven size that drift off a regular grid, edges are blurred or anti-aliased,
compression adds color noise, each block contains dozens of near-identical shades, and the
background is rarely cleanly transparent. Pixfect turns such an image into true pixel art:
one solid color per logical pixel, on a regular grid, with a limited palette, at native
resolution.

Primary actor: a game developer, indie artist, or hobbyist who generated pixel art with an
AI tool and needs a usable asset (sprite, tile, icon, illustration).

### User Story 1 - One-click cleanup of a single image (Priority: P1)

The user opens an AI-generated pixel-art image. Pixfect automatically detects the size and
position of the underlying pixel grid, rebuilds the image so that every logical pixel is a
single solid color, reduces the noise of near-duplicate shades to a clean palette, and shows
the result next to the original. The user exports the result as a native-resolution image
(e.g., 64×64) and optionally as an upscaled copy (e.g., ×8) with perfectly sharp edges.

**Why this priority**: This is the core promise of the product. On its own it already
delivers a usable pixel-perfect asset from a messy input.

**Independent Test**: Take a known clean pixel-art image, upscale it by a non-integer
factor, blur it, add compression noise, then feed it to Pixfect with default settings. The
exported native-resolution image is compared to the original.

**Acceptance Scenarios**:

1. **Given** an AI-generated image whose apparent pixel blocks are about 8–9 screen pixels
   wide, **When** the user opens it, **Then** Pixfect detects the logical grid and shows a
   preview where each logical pixel is one solid color.
2. **Given** a processed image, **When** the user exports at native resolution, **Then** the
   exported file has one image pixel per logical pixel and contains no colors outside the
   resulting palette.
3. **Given** a processed image, **When** the user exports with an upscale factor of N,
   **Then** every logical pixel becomes an N×N block of a single identical color (no
   blending at block edges).
4. **Given** an input with soft anti-aliased edges and compression artifacts, **When** it is
   processed with default settings, **Then** the output contains no intermediate
   "halo" shades produced by blur between two neighboring colors.

---

### User Story 2 - Tune the result (Priority: P2)

When automatic detection is not ideal, the user adjusts the result with immediate preview:
grid cell size and offset, number of palette colors, choice of a predefined or imported
palette, background removal, and outline/edge cleanup. A grid overlay on the original helps
the user see whether the detected grid lines up with the artwork.

**Why this priority**: Automatic detection cannot be right for every input. Manual control
turns "mostly right" into "exactly right" and builds user trust.

**Independent Test**: Load an image where automatic grid detection is deliberately
ambiguous, override the grid size and offset manually, change the color count, and verify
the preview and export reflect each change.

**Acceptance Scenarios**:

1. **Given** a loaded image, **When** the user toggles the grid overlay, **Then** the
   detected grid is drawn over the original image at the current zoom level.
2. **Given** a detected grid size of 8, **When** the user changes it to 16 or nudges the
   offset, **Then** the preview updates to reflect the new grid.
3. **Given** a processed image with 40 colors, **When** the user sets the palette to 16
   colors, **Then** the output uses at most 16 colors.
4. **Given** the user imports a palette file (or picks a predefined palette), **When** the
   image is reprocessed, **Then** every output color belongs to that palette.
5. **Given** an image on a solid or near-solid background, **When** the user enables
   background removal, **Then** background pixels become fully transparent and all other
   pixels are fully opaque (no partial transparency).
6. **Given** any adjustment, **When** the user chooses "reset", **Then** settings return to
   the automatically detected values.

---

### User Story 3 - Consistent cleanup of a set of images (Priority: P3)

The user processes several related images at once (e.g., characters, tiles, or animation
frames from the same AI session) so they share the same grid scale and the same palette,
making the set visually consistent. Results are exported together.

**Why this priority**: Inconsistency *between* AI-generated assets is a major pain point
for game assets, but it builds on the single-image pipeline and is not required for a
first usable version.

**Independent Test**: Load 5 images generated with slightly different color tints, process
them as one set with a shared 16-color palette, and verify all outputs use exactly the same
palette and that exports are produced for all 5.

**Acceptance Scenarios**:

1. **Given** several images loaded as a set, **When** the user processes them, **Then** a
   single shared palette is computed and applied to all images.
2. **Given** a set with a shared palette, **When** the user edits one palette color,
   **Then** the change applies to every image in the set.
3. **Given** a processed set, **When** the user exports, **Then** one output file per
   input is produced with consistent, predictable file names.

---

### Edge Cases

- Input is already clean pixel art at native resolution (1 image pixel = 1 logical pixel):
  output MUST be identical to the input (no degradation).
- Input is already clean but upscaled by an integer factor: output MUST equal the
  downscaled original exactly.
- No regular grid can be detected (e.g., a photo or painterly image): the user is told
  detection confidence is low and can set the grid manually.
- Grid scale drifts across the image (blocks of 8, 9, 8, 9 px): detection MUST tolerate
  non-integer and slightly inconsistent cell sizes.
- Very small images (under 16×16 logical pixels) or very large inputs (above 4096×4096
  source pixels): very small ones are processed normally; oversized inputs are rejected or
  processed with a clear warning instead of freezing.
- Images with existing partial transparency: alpha is normalized to fully transparent or
  fully opaque.
- Single-pixel details (eyes, highlights) that occupy only part of a cell: the dominant
  color of the cell wins, and the user can adjust the grid if detail is lost.
- Unsupported or corrupt file: clear error message, no crash.
- Requested palette size larger than the number of distinct colors in the image: the
  image keeps its actual colors without error.

## Requirements *(mandatory)*

### Functional Requirements

**Input**

- **FR-001**: Users MUST be able to open raster images in PNG, JPEG, and WebP formats, by
  file selection, drag-and-drop, and pasting from the clipboard.
- **FR-002**: The system MUST reject unsupported, corrupt, or oversized files with a clear
  message explaining the reason.

**Grid detection & resampling**

- **FR-003**: The system MUST automatically estimate the logical pixel grid (cell width,
  cell height, horizontal and vertical offset), including non-integer cell sizes.
- **FR-004**: The system MUST report a detection confidence and flag low-confidence results
  to the user.
- **FR-005**: The system MUST produce an output where each logical pixel is exactly one
  color, chosen as the representative (dominant) color of the corresponding cell rather
  than an average that introduces new blended shades.
- **FR-006**: Users MUST be able to override cell size and offset manually.

**Color & palette**

- **FR-007**: The system MUST merge perceptually near-identical shades (noise, compression,
  anti-aliasing) into a reduced palette automatically.
- **FR-008**: Users MUST be able to set a maximum number of colors (from 2 to 256).
- **FR-009**: Users MUST be able to apply a predefined palette or import a palette from
  common palette file formats (at minimum: plain hex list, GIMP palette, and a palette
  image), mapping all output colors to it.
- **FR-010**: The system MUST display the resulting palette with the colors it contains.

**Transparency & cleanup**

- **FR-011**: Users MUST be able to remove the background, either automatically (dominant
  border color) or by picking the background color.
- **FR-012**: Output transparency MUST be binary: each pixel fully opaque or fully
  transparent.
- **FR-013**: The system MUST remove isolated stray pixels (single cells differing from all
  neighbors and not part of a line) when the cleanup option is enabled, which it is by
  default.

**Preview & interaction**

- **FR-014**: The system MUST show the original and the result side by side or with a
  comparison toggle, with zoom (including integer zoom levels with sharp pixels) and pan.
- **FR-015**: The system MUST overlay the detected grid on the original on demand.
- **FR-016**: Changes to any setting MUST update the preview without requiring the user to
  restart the process.
- **FR-017**: Users MUST be able to reset all settings to the automatically detected values.

**Output**

- **FR-018**: Users MUST be able to export the result as PNG at native resolution and at an
  integer upscale factor of their choice (1× to 32×), without any blending.
- **FR-019**: Users MUST be able to export the resulting palette in the same formats
  supported for import.
- **FR-020**: Exported images MUST contain only colors from the displayed palette (plus
  full transparency when enabled).

**Sets (P3)**

- **FR-021**: Users MUST be able to process multiple images as a set sharing one grid
  scale setting and one palette.
- **FR-022**: Users MUST be able to export all images of a set in one action.

**Privacy**

- **FR-023**: User images MUST NOT leave the user's device or be stored by the
  application beyond the current session, unless the user explicitly saves them.

**Scope**

- **FR-024**: The application MUST be delivered as an installable desktop application for
  Windows, macOS, and Linux, and MUST work fully offline.
- **FR-025**: v1 MUST accept still images only. Animated files (e.g., animated GIF) MUST be
  rejected with a message suggesting the user load the frames as an Image Set (User
  Story 3), which gives them a shared grid and palette.

### Key Entities

- **Source Image**: the imported AI-generated image; attributes: dimensions, format, origin
  file name.
- **Pixel Grid**: the estimated logical grid; attributes: cell width, cell height, offset
  X/Y, confidence, whether manually overridden.
- **Palette**: an ordered list of colors; can be automatic, predefined, or imported; has a
  maximum size; may be shared across a set.
- **Processing Settings**: grid parameters, palette choice and size, background removal
  mode, stray-pixel cleanup flag, upscale factor.
- **Result Image**: the pixel-perfect output at native resolution, linked to one Source
  Image, its Pixel Grid, Palette, and Processing Settings.
- **Image Set**: a group of Source Images processed with shared settings and palette.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a reference set of at least 50 degraded images (clean pixel art upscaled
  by non-integer factors 4–12, blurred, and compressed), the detected logical resolution
  matches the original in at least 90% of cases.
- **SC-002**: On the same reference set, when the grid is correctly detected, at least 98%
  of output pixels match the original image's colors (within the merged palette).
- **SC-003**: 100% of exported images contain exactly one color per logical pixel and no
  colors outside the displayed palette.
- **SC-004**: Clean pixel-art input (native or integer-upscaled) is returned unchanged in
  100% of test cases.
- **SC-005**: For a 1024×1024 input, the first result is shown within 3 seconds of opening
  the file on a typical consumer laptop, and setting changes update the preview within 1
  second.
- **SC-006**: A first-time user can go from opening an image to exporting a cleaned asset
  in under 1 minute without reading documentation, in at least 80% of usability test
  sessions.
- **SC-007**: In user testing, at least 75% of AI-generated sample images are rated
  "usable as-is" by participants after automatic processing, without manual adjustment.

## Assumptions

- Target users are game developers, artists, and hobbyists working on a personal computer;
  mobile/phone-optimized use is out of scope for v1.
- Inputs are single still images of pixel-art style; a sprite sheet can be processed as one
  image or as a set, but automatic slicing of sprite sheets into frames is out of scope
  for v1.
- No user accounts, cloud storage, or sharing features are needed; everything happens
  locally in the desktop application, with no network access required.
- Animation playback, animated export, and per-frame timing are out of scope for v1;
  animation frames are handled as a set of still images.
- Pixel-level manual drawing/editing tools (pencil, fill) are out of scope for v1; users
  can finish touch-ups in their existing pixel-art editor.
- AI generation itself is out of scope: Pixfect only cleans up images the user already has.
- Predefined palettes include a small curated set of well-known public-domain/freely
  licensed palettes.
- "Perceptually near-identical" colors are judged using a standard perceptual color
  difference measure, with a sensible default threshold exposed indirectly through the
  color-count setting.
- Maximum supported input size is 4096×4096 source pixels for v1.
