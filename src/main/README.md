# `src/main` — Electron main process

`window.ts` creates the sandboxed, context-isolated window and blocks every remote request
(the app is offline). `ipc.ts` holds the validated IPC handlers with injected I/O so they can be
tested without Electron; `index.ts` wires them to Electron's dialogs, file system and clipboard.
