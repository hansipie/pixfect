# `src/renderer` — user interface

React app in a sandboxed renderer. It talks to the OS only through `window.pixfect`
(`src/preload`, contract in `contracts/ipc.md`) and runs all processing in a Web Worker.

| Folder | Responsibility |
|--------|----------------|
| `app/` | App shell and state: loading, processing, export flows (`App.tsx`, `state.ts`, `setState.ts`, `settingsState.ts`, `loadImage.ts`, `imageCodec.ts`) |
| `screens/` | Title screen, workspace, settings panel, arcade dialogs |
| `components/` | CRT frame, menu items, steppers, hearts, pixel canvas, grid overlay, palette swatches, set strip |
| `worker/` | Worker protocol, handler (newest job wins), client (stale jobs rejected), core bindings |
| `styles/` | Design tokens and global styles (contracts/ui-design.md) |
| `assets/` | Bundled pixel font (OFL) and pixel icons — nothing is loaded from the network |
