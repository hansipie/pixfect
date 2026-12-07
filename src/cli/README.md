# cli

Command line tools running the core library in Node, without Electron. Read-only.

| Module | Responsibility | Public interface |
|--------|----------------|------------------|
| `scan.ts` | Entry point of `npm run scan` | none |
| `scanDirectory.ts` | Audit of a directory tree and report | `scanDirectory`, `formatReport` |
| `decode.ts` | PNG and JPEG decoding in Node | `decodeImage` |
