/** App shell: CRT frame, screen routing, loading, processing and export flows. */
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { CrtFrame } from '../components/CrtFrame';
import { Dialog, type DialogChoice } from '../screens/Dialog';
import { ScanResults } from '../screens/ScanResults';
import { TitleScreen } from '../screens/TitleScreen';
import { Workspace } from '../screens/Workspace';
import { SettingsPanel } from '../screens/SettingsPanel';
import { GridOverlay } from '../components/GridOverlay';
import { EditablePalette } from '../components/PaletteSwatches';
import { useDebounced } from './settingsState';
import { useFolderScan, type RepairItem } from './useFolderScan';
import { SetStrip } from '../components/SetStrip';
import { MenuItem } from '../components/MenuItem';
import { initialSetState, setReducer } from './setState';
import { initialState, reducer } from './state';
import { LoadError, loadImageFile, type Codec } from './loadImage';
import { decodeImage, encodePng } from './imageCodec';
import { StaleJobError, type WorkerClient } from '../worker/client';
import { upscale } from '../../core/export/upscale';
import { exportFileName, pastedFileName, stripExtension } from '../../core/export/naming';
import { getPreset } from '../../core/palette/presets';
import { parsePalette, serializePalette, type PaletteFormat } from '../../core/palette/io';
import { editPaletteColor } from '../../core/palette/edit';
import { getPixel } from '../../core/image';
import type { Color } from '../../core/color/types';
import type { Palette, SourceImage } from '../../core/types';
import type { ProcessingSettings } from '../../core/settings';
import { MAX_FILE_BYTES, type FilePayload, type PixfectBridge } from '../../shared/bridge';

export interface AppProps {
  bridge: PixfectBridge;
  worker: WorkerClient;
  codec?: Codec;
}

const DEFAULT_CODEC: Codec = { decode: decodeImage, encode: encodePng };

function errorMessage(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'UNEXPECTED ERROR';
}

/**
 * A dropped file is read through main when it has a path on disk (main checks it and remembers
 * its folder). Files without a path (Wayland document portal, sandboxed apps, browsers) are read
 * here; the decoder then checks the content like any other image.
 */
async function readDropped(bridge: PixfectBridge, file: File): Promise<FilePayload> {
  const path = bridge.pathForFile(file);
  if (path) return bridge.readDroppedFile(path);
  if (file.size > MAX_FILE_BYTES) {
    throw new LoadError('TOO LARGE', 'FILE TOO LARGE - MAX 50 MB', 'too-large');
  }
  return { fileName: file.name || 'dropped.png', bytes: new Uint8Array(await file.arrayBuffer()) };
}

/** Up/Down move focus between menu items across rows (Left/Right is handled inside rows). */
function onRootKeyDown(e: KeyboardEvent<HTMLDivElement>) {
  if (e.defaultPrevented || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-menu-item]')).filter(
    (el) => !(el as HTMLButtonElement).disabled && el.tabIndex >= 0,
  );
  const current = items.indexOf(document.activeElement as HTMLElement);
  if (current < 0) return;
  const row = (el: HTMLElement | undefined) => el?.closest('[role="group"]');
  const step = e.key === 'ArrowDown' ? 1 : -1;
  let i = current + step;
  while (i >= 0 && i < items.length && row(items[i]) === row(items[current])) i += step;
  const target = items[i];
  if (target) {
    e.preventDefault();
    target.focus();
  }
}

export function App({ bridge, worker, codec = DEFAULT_CODEC }: AppProps) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const [exportScale, setExportScale] = useState(8);
  const [dragging, setDragging] = useState(false);
  const [customPalette, setCustomPalette] = useState<Palette | null>(null);
  const [picking, setPicking] = useState(false);
  const [set, setDispatch] = useReducer(setReducer, undefined, initialSetState);
  const pasteCount = useRef(0);
  /** Ids currently loaded in the worker, so replacing an image or set frees them. */
  const loadedIds = useRef(new Set<string>());
  /** Handle (from main) of each loaded image read from disk, by image id: RELOAD, export folder. */
  const reloadTokens = useRef(new Map<string, string>());
  const openSetRef = useRef<() => Promise<void>>(async () => undefined);
  const activeIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeIdRef.current = set.activeId;
  }, [set.activeId]);
  const { source, settings } = state;
  const inSet = set.members.length >= 2;
  // Settings changes are debounced (100 ms) before reprocessing (FR-016).
  const debouncedSettings = useDebounced(settings);
  const activePalette = useMemo<Palette | null>(() => {
    if (debouncedSettings.paletteMode === 'preset') return getPreset(debouncedSettings.paletteRef);
    if (debouncedSettings.paletteMode === 'imported') return customPalette;
    return null;
  }, [debouncedSettings.paletteMode, debouncedSettings.paletteRef, customPalette]);

  useEffect(() => {
    bridge.getPrefs().then(
      (p) => setExportScale(p.lastExportScale),
      () => undefined,
    );
  }, [bridge]);

  const showError = useCallback((err: unknown) => {
    if (err instanceof LoadError && err.reason === 'animated') {
      // FR-025: animated files are refused, but their frames can be loaded as a set.
      const run = () => void openSetRef.current();
      dispatch({
        type: 'load-fail',
        title: err.title,
        message: err.message,
        action: { label: 'LOAD AS SET', run },
      });
    } else if (err instanceof LoadError) {
      dispatch({ type: 'load-fail', title: err.title, message: err.message });
    } else dispatch({ type: 'load-fail', title: 'GAME OVER', message: errorMessage(err) });
  }, []);

  const {
    scan,
    start: startScan,
    stop: stopScan,
    close: closeScan,
  } = useFolderScan({ bridge, worker, codec, onError: showError });
  const [lastScanned, setLastScanned] = useState<string | null>(null);

  const unloadAll = useCallback(() => {
    for (const id of loadedIds.current) worker.unload(id);
    loadedIds.current.clear();
    reloadTokens.current.clear();
    setDispatch({ type: 'set-clear' });
  }, [worker]);

  const adoptSingle = useCallback(
    (loaded: SourceImage) => {
      unloadAll();
      worker.load(loaded.id, loaded.pixels);
      loadedIds.current.add(loaded.id);
      dispatch({ type: 'load-ok', source: loaded });
    },
    [unloadAll, worker],
  );

  const load = useCallback(
    async (payload: FilePayload) => {
      stopScan(); // e.g. an image dropped during a scan: the worker is needed for it
      dispatch({ type: 'load-start' });
      try {
        const loaded = await loadImageFile(payload, codec);
        adoptSingle(loaded);
        if (payload.reloadToken) reloadTokens.current.set(loaded.id, payload.reloadToken);
      } catch (err) {
        showError(err);
      }
    },
    [codec, showError, adoptSingle, stopScan],
  );

  const openSet = useCallback(async () => {
    try {
      const files = await bridge.openImages({ multi: true });
      const [first] = files;
      if (!first) return;
      if (files.length === 1) {
        await load(first);
        return;
      }
      dispatch({ type: 'load-start' });
      const members: SourceImage[] = [];
      const skipped: string[] = [];
      const tokens = new Map<string, string>();
      for (const f of files) {
        try {
          const member = await loadImageFile(f, codec);
          members.push(member);
          if (f.reloadToken) tokens.set(member.id, f.reloadToken);
        } catch {
          skipped.push(f.fileName.toUpperCase());
        }
      }
      const [lead] = members;
      if (!lead) {
        dispatch({
          type: 'load-fail',
          title: 'NO IMAGES',
          message: 'NONE OF THE FILES COULD BE LOADED',
        });
        return;
      }
      if (members.length === 1) adoptSingle(lead);
      else {
        unloadAll();
        for (const m of members) {
          worker.load(m.id, m.pixels);
          loadedIds.current.add(m.id);
        }
        setDispatch({ type: 'set-loaded', members });
        dispatch({ type: 'load-ok', source: lead });
      }
      for (const [id, token] of tokens) reloadTokens.current.set(id, token);
      if (skipped.length > 0) {
        dispatch({
          type: 'show-dialog',
          dialog: {
            title: 'SKIPPED',
            message: `${skipped.length} FILE(S) SKIPPED: ${skipped.join(', ')}`,
          },
        });
      }
    } catch (err) {
      showError(err);
    }
  }, [bridge, codec, load, showError, unloadAll, adoptSingle, worker]);
  useEffect(() => {
    openSetRef.current = openSet;
  }, [openSet]);

  const open = useCallback(async () => {
    try {
      const [first] = await bridge.openImages({ multi: false });
      if (first) await load(first);
    } catch (err) {
      showError(err);
    }
  }, [bridge, load, showError]);

  /** The scan is kept while the image is open, so that CLOSE returns to the list. */
  const openScanned = useCallback(
    async (item: RepairItem) => {
      setLastScanned(item.token);
      try {
        await load(await bridge.reloadFile(item.token));
      } catch (err) {
        showError(err);
      }
    },
    [bridge, load, showError],
  );

  const paste = useCallback(async () => {
    try {
      const bytes = await bridge.readClipboardImage();
      if (!bytes) {
        dispatch({
          type: 'show-dialog',
          dialog: { title: 'EMPTY', message: 'NO IMAGE IN CLIPBOARD' },
        });
        return;
      }
      pasteCount.current += 1;
      await load({ fileName: pastedFileName(pasteCount.current), bytes });
    } catch (err) {
      showError(err);
    }
  }, [bridge, load, showError]);

  // Drag & drop anywhere on the window.
  useEffect(() => {
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    // dragenter/dragleave fire for every element crossed (and bubble to window), so a single
    // dragleave does not mean the file left the window. Counting them keeps the hint steady.
    let depth = 0;
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth += 1;
      setDragging(true);
    };
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault(); // required for the drop event to fire
    };
    const onLeave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      readDropped(bridge, file).then(load).catch(showError);
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [bridge, load, showError]);

  // Process whenever the image (or set), the (debounced) settings or the palette change.
  // Stale jobs are dropped. A set is processed as one job so it shares a grid size and palette.
  const setIds = inSet ? set.members.map((m) => m.id).join('|') : '';
  const singleId = inSet ? null : (source?.id ?? null);
  useEffect(() => {
    let cancelled = false;
    const fail = (err: unknown) => {
      if (!cancelled && !(err instanceof StaleJobError))
        dispatch({ type: 'process-fail', message: errorMessage(err) });
    };
    if (setIds) {
      worker
        .processSet(setIds.split('|'), debouncedSettings, activePalette)
        .then(({ palette, results }) => {
          if (cancelled) return;
          setDispatch({ type: 'set-results', results, palette });
          const active = results.find((r) => r.sourceId === activeIdRef.current) ?? results[0];
          if (active) dispatch({ type: 'process-ok', result: active });
        }, fail);
    } else if (singleId) {
      worker.process(singleId, debouncedSettings, activePalette).then((result) => {
        if (!cancelled) dispatch({ type: 'process-ok', result });
      }, fail);
    }
    return () => {
      cancelled = true;
    };
  }, [setIds, singleId, debouncedSettings, activePalette, worker]);

  const selectMember = useCallback(
    (id: string) => {
      const member = set.members.find((m) => m.id === id);
      if (!member) return;
      setDispatch({ type: 'set-select', id });
      dispatch({ type: 'show-member', source: member, result: set.results.get(id) ?? null });
    },
    [set.members, set.results],
  );

  const exportAll = useCallback(
    async (scale: number) => {
      try {
        const files = await Promise.all(
          set.members.map(async (m) => {
            const r = set.results.get(m.id);
            if (!r) throw new Error('SET IS STILL PROCESSING');
            return {
              name: exportFileName(m.fileName, scale),
              bytes: await codec.encode(upscale(r.pixels, scale)),
            };
          }),
        );
        const saved = await bridge.saveMany(
          files,
          reloadTokens.current.get(set.members[0]?.id ?? ''),
        );
        if (saved)
          dispatch({
            type: 'show-dialog',
            dialog: { title: 'SAVED', message: `${saved.length} FILES SAVED` },
          });
      } catch (err) {
        dispatch({
          type: 'show-dialog',
          dialog: { title: 'GAME OVER', message: errorMessage(err) },
        });
      }
    },
    [bridge, codec, set.members, set.results],
  );

  const updateSettings = useCallback(
    (patch: Partial<ProcessingSettings>) => dispatch({ type: 'update-settings', patch }),
    [],
  );

  const importPalette = useCallback(async () => {
    try {
      const file = await bridge.openPalette();
      if (!file) return;
      const content = file.fileName.toLowerCase().endsWith('.png')
        ? await codec.decode(file.bytes)
        : file.bytes;
      const palette = parsePalette(file.fileName, content);
      setCustomPalette(palette);
      updateSettings({ paletteMode: 'imported', paletteRef: palette.id });
    } catch (err) {
      dispatch({
        type: 'show-dialog',
        dialog: { title: 'BAD PALETTE', message: errorMessage(err) },
      });
    }
  }, [bridge, codec, updateSettings]);

  const savePalette = useCallback(
    async (format: PaletteFormat) => {
      const palette = state.result?.palette;
      if (!palette || !source) return;
      try {
        const bytes =
          format === 'png'
            ? await codec.encode(serializePalette(palette, 'png'))
            : serializePalette(palette, format);
        const saved = await bridge.saveFile({
          suggestedName: `${stripExtension(source.fileName)}-palette.${format}`,
          filters: format,
          bytes,
          nextTo: reloadTokens.current.get(source.id),
        });
        if (saved) dispatch({ type: 'show-dialog', dialog: { title: 'SAVED', message: saved } });
      } catch (err) {
        dispatch({
          type: 'show-dialog',
          dialog: { title: 'GAME OVER', message: errorMessage(err) },
        });
      }
    },
    [bridge, codec, source, state.result],
  );

  const editSwatch = useCallback(
    (index: number, color: Color) => {
      const palette = state.result?.palette;
      if (!palette) return;
      const edited = editPaletteColor(palette, index, color);
      setCustomPalette(edited);
      updateSettings({ paletteMode: 'imported', paletteRef: edited.id });
    },
    [state.result, updateSettings],
  );

  const pickBackground = useCallback(
    (x: number, y: number) => {
      if (!source) return;
      const [r, g, b] = getPixel(source.pixels, x, y);
      setPicking(false);
      updateSettings({ background: { pick: { r, g, b } } });
    },
    [source, updateSettings],
  );

  const exportResult = useCallback(
    async (scale: number) => {
      if (!state.result || !source) return;
      try {
        const bytes = await codec.encode(upscale(state.result.pixels, scale));
        const saved = await bridge.saveFile({
          suggestedName: exportFileName(source.fileName, scale),
          filters: 'png',
          bytes,
          nextTo: reloadTokens.current.get(source.id),
        });
        if (scale > 1) void bridge.setPrefs({ lastExportScale: scale }).catch(() => undefined);
        if (saved) dispatch({ type: 'show-dialog', dialog: { title: 'SAVED', message: saved } });
      } catch (err) {
        dispatch({
          type: 'show-dialog',
          dialog: { title: 'GAME OVER', message: errorMessage(err) },
        });
      }
    },
    [bridge, codec, source, state.result],
  );

  /** Reads the current image again from disk (e.g. after editing it elsewhere), keeping settings. */
  const reloadImage = useCallback(async () => {
    const old = source;
    const token = old ? reloadTokens.current.get(old.id) : undefined;
    if (!old || !token) return;
    dispatch({ type: 'load-start' });
    try {
      const payload = await bridge.reloadFile(token);
      const loaded = await loadImageFile(payload, codec);
      worker.unload(old.id);
      loadedIds.current.delete(old.id);
      reloadTokens.current.delete(old.id);
      worker.load(loaded.id, loaded.pixels);
      loadedIds.current.add(loaded.id);
      reloadTokens.current.set(loaded.id, token);
      setPicking(false);
      dispatch({ type: 'reload-ok', source: loaded });
    } catch (err) {
      showError(err);
    }
  }, [bridge, codec, showError, source, worker]);
  const canReload = !inSet && !!source && reloadTokens.current.has(source.id);

  const closeImage = useCallback(() => {
    setPicking(false);
    unloadAll();
    dispatch({ type: 'close-image' });
  }, [unloadAll]);

  const dialogChoices: DialogChoice[] = [];
  if (state.dialog?.action) {
    const { label, run } = state.dialog.action;
    dialogChoices.push({
      label,
      onSelect: () => {
        dispatch({ type: 'close-dialog' });
        run();
      },
    });
  }
  dialogChoices.push({ label: 'OK', onSelect: () => dispatch({ type: 'close-dialog' }) });

  return (
    <div style={{ height: '100%' }} onKeyDown={onRootKeyDown}>
      <CrtFrame>
        {source ? (
          <Workspace
            source={source}
            result={state.result}
            status={state.status}
            exportScale={exportScale}
            onExportScale={setExportScale}
            onExport={(s) => void exportResult(s)}
            onClose={closeImage}
            onReload={canReload ? () => void reloadImage() : undefined}
            settingsPanel={
              <SettingsPanel
                settings={settings}
                autoGrid={state.autoGrid}
                customPaletteName={customPalette?.name ?? null}
                picking={picking}
                onChange={updateSettings}
                onReset={() => {
                  setPicking(false);
                  dispatch({ type: 'reset-settings' });
                }}
                onImportPalette={() => void importPalette()}
                onSavePalette={(f) => void savePalette(f)}
                onTogglePick={() => setPicking((v) => !v)}
              />
            }
            {...(inSet
              ? {
                  setStrip: (
                    <SetStrip
                      members={set.members}
                      activeId={set.activeId}
                      onSelect={selectMember}
                      results={set.results}
                    />
                  ),
                  extraExport: (
                    <>
                      <MenuItem
                        label="EXPORT ALL"
                        onActivate={() => void exportAll(1)}
                        disabled={set.results.size < set.members.length}
                        testId="export-all"
                      />
                      <MenuItem
                        label={`EXPORT ALL X${exportScale}`}
                        onActivate={() => void exportAll(exportScale)}
                        disabled={set.results.size < set.members.length}
                        testId="export-all-scaled"
                      />
                    </>
                  ),
                }
              : {})}
            paletteView={
              <EditablePalette palette={state.result?.palette ?? null} onEdit={editSwatch} />
            }
            {...(state.result
              ? {
                  originalOverlay: (scale: number) => (
                    <GridOverlay
                      cutsX={state.result?.grid.cutsX ?? []}
                      cutsY={state.result?.grid.cutsY ?? []}
                      width={source.pixels.width}
                      height={source.pixels.height}
                      scale={scale}
                    />
                  ),
                }
              : {})}
            {...(picking ? { onPickOriginal: pickBackground } : {})}
          />
        ) : scan ? (
          <ScanResults
            scan={scan}
            lastOpened={lastScanned}
            busy={state.status === 'decoding'}
            onSelect={(item) => void openScanned(item)}
            onStop={stopScan}
            onClose={closeScan}
          />
        ) : (
          <TitleScreen
            onOpen={() => void open()}
            onPaste={() => void paste()}
            onOpenSet={() => void openSet()}
            onScan={() => void startScan()}
            busy={state.status === 'decoding'}
          />
        )}
        {dragging ? (
          <div className="drop-hint" data-testid="drop-hint">
            DROP TO LOAD
          </div>
        ) : null}
        {state.dialog ? (
          <Dialog
            title={state.dialog.title}
            message={state.dialog.message}
            choices={dialogChoices}
          />
        ) : null}
      </CrtFrame>
    </div>
  );
}
