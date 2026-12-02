/** Crisp pixel view: integer zoom (or FIT), drag to pan, optional pixel picking and overlay. */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type MouseEvent,
} from 'react';
import type { RgbaImage } from '../../core/image';

export type Zoom = number | 'fit';

interface Props {
  image: RgbaImage | null;
  zoom: Zoom;
  label: string;
  testId: string;
  onPick?: (x: number, y: number) => void;
  overlay?: (scale: number) => ReactNode;
}

/**
 * FIT fills the pane: the exact ratio, not rounded down to an integer (rounding left up to half
 * the pane empty for small results). Integer zooms stay available for pixel-exact viewing.
 */
export function fitScale(image: RgbaImage, box: { w: number; h: number }): number {
  if (box.w <= 0 || box.h <= 0) return 1;
  return Math.min(box.w / image.width, box.h / image.height);
}

export function PixelCanvas({ image, zoom, label, testId, onPick, overlay }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  // Pan resets whenever the zoom or image size changes (tracked by viewKey).
  const [panState, setPanState] = useState({ key: '', x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(
    null,
  );

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setBox({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(image.data), image.width, image.height),
      0,
      0,
    );
  }, [image]);

  if (!image) {
    // Same container (and boxRef) as the image view, so FIT is measured as soon as an image arrives.
    return (
      <div ref={boxRef} className="pixel-canvas" data-testid={testId} aria-label={label}>
        <p className="hint" style={{ padding: 16 }}>
          NO IMAGE
        </p>
      </div>
    );
  }

  const viewKey = `${zoom}|${image.width}|${image.height}`;
  const pan = panState.key === viewKey ? panState : { x: 0, y: 0 };
  const setPan = (p: { x: number; y: number }) => setPanState({ key: viewKey, ...p });
  const scale = zoom === 'fit' ? fitScale(image, box) : zoom;
  const w = image.width * scale;
  const h = image.height * scale;
  const left = box.w > 0 ? Math.round((box.w - w) / 2) : 0;
  const top = box.h > 0 ? Math.round((box.h - h) / 2) : 0;

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    setPan({ x: d.px + dx, y: d.py + dy });
  }

  function onPointerUp() {
    // Keep `moved` until the click event so a drag does not count as a pick.
    setTimeout(() => {
      drag.current = null;
    }, 0);
  }

  // The click is handled on the container: pointer capture (used for panning) retargets it there.
  function onClick(e: MouseEvent<HTMLDivElement>) {
    if (!onPick || !image || drag.current?.moved || !layerRef.current) return;
    const rect = layerRef.current.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / scale);
    const y = Math.floor((e.clientY - rect.top) / scale);
    if (x >= 0 && y >= 0 && x < image.width && y < image.height) onPick(x, y);
  }

  return (
    <div
      ref={boxRef}
      className={`pixel-canvas${onPick ? ' pixel-canvas--pick' : ''}`}
      data-testid={testId}
      data-scale={String(Number(scale.toFixed(3)))}
      data-pan={`${pan.x},${pan.y}`}
      role="img"
      aria-label={`${label} ${image.width}X${image.height}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onClick={onClick}
    >
      <div
        ref={layerRef}
        data-testid={`${testId}-layer`}
        style={{
          position: 'absolute',
          left,
          top,
          width: w,
          height: h,
          transform: `translate(${pan.x}px, ${pan.y}px)`,
        }}
      >
        <canvas
          ref={canvasRef}
          width={image.width}
          height={image.height}
          style={{ width: `${w}px`, height: `${h}px` }}
        />
        {overlay ? overlay(scale) : null}
      </div>
    </div>
  );
}
