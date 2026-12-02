# Contract: Core Processing Library (`src/core`)

Pure TypeScript, no DOM/Node/Electron imports (enforced by lint). All functions are
deterministic for identical inputs. Types refer to [data-model.md](../data-model.md).

```ts
// Input inspection
sniffFormat(bytes: Uint8Array): { format: 'png'|'jpeg'|'webp'|'gif'|'unknown'; animated: boolean }
validateInput(meta: { byteSize: number; width: number; height: number; format; animated }):
  { ok: true } | { ok: false; reason: 'unsupported'|'animated'|'too-large'|'corrupt'; message: string }

// Pipeline stages
detectGrid(img: RgbaImage): PixelGrid                                    // FR-003, FR-004
resample(img: RgbaImage, grid: PixelGrid, opts: { edgeMargin: number }): RgbaImage   // FR-005
buildAutoPalette(imgs: RgbaImage[], opts: { maxColors: number; mergeThreshold: number; seed?: number }): Palette
mapToPalette(img: RgbaImage, palette: Palette): RgbaImage                // FR-007, FR-009, FR-020
removeBackground(img: RgbaImage, mode: 'auto' | { pick: Color }, tolerance: number): RgbaImage  // FR-011
binarizeAlpha(img: RgbaImage): RgbaImage                                 // FR-012
removeStrayPixels(img: RgbaImage): { img: RgbaImage; removed: number }   // FR-013
upscale(img: RgbaImage, factor: number): RgbaImage                       // FR-018, nearest only

// Orchestration
process(src: RgbaImage, settings: ProcessingSettings, cache?: StageCache): { result: ResultImage; cache: StageCache }

// Palette I/O (FR-009, FR-019)
parsePalette(fileName: string, bytes: Uint8Array | RgbaImage): Palette   // .hex | .gpl | .png
serializePalette(p: Palette, format: 'hex'|'gpl'|'png'): Uint8Array | RgbaImage
```

## Guarantees (each covered by tests)

1. `resample` output colors ⊆ colors present in the corresponding source cells.
2. `process` output: every pixel RGB ∈ `palette.colors`; alpha ∈ {0, 255}.
3. `upscale(img, n)`: pixel (x, y) equals `img` pixel (⌊x/n⌋, ⌊y/n⌋).
4. Idempotence: `process(clean native image)` returns the input unchanged (SC-004);
   `process(integer-upscaled clean image)` returns the original (SC-004).
5. `detectGrid` on an image with no periodic structure returns `confidence < 0.5`.
6. `parsePalette(serializePalette(p, f))` equals `p` for every supported format.
7. Invalid parameters (out of ranges in data-model) throw a typed `PixfectError` with a
   user-presentable message.
