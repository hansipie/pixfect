# `src/preload` — bridge

Exposes the typed `window.pixfect` API (`src/shared/bridge.ts`) with `contextBridge`. Errors keep
their code across IPC via a `{ ok, value | error }` envelope.
