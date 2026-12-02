/** Thumbnails of the images in a set; the active member is edited in the main panes. */
import { useEffect, useRef } from 'react';
import type { RgbaImage } from '../../core/image';
import type { ResultImage, SourceImage } from '../../core/types';

interface Props {
  members: SourceImage[];
  activeId: string | null;
  onSelect: (id: string) => void;
  results?: Map<string, ResultImage>;
}

function Thumb({ image }: { image: RgbaImage }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    ctx?.putImageData(
      new ImageData(new Uint8ClampedArray(image.data), image.width, image.height),
      0,
      0,
    );
  }, [image]);
  return <canvas ref={ref} width={image.width} height={image.height} />;
}

export function SetStrip({ members, activeId, onSelect, results }: Props) {
  return (
    <div className="controls" data-testid="set-strip">
      <span className="section-title">SET {members.length} IMAGES</span>
      <div className="set-strip" role="group" aria-label="set members">
        {members.map((m) => (
          <button
            type="button"
            key={m.id}
            className={`set-thumb${m.id === activeId ? ' set-thumb--active' : ''}`}
            data-testid={`set-thumb-${m.id}`}
            data-menu-item=""
            aria-pressed={m.id === activeId}
            title={m.fileName}
            aria-label={m.fileName}
            onClick={() => onSelect(m.id)}
          >
            <Thumb image={results?.get(m.id)?.pixels ?? m.pixels} />
          </button>
        ))}
      </div>
    </div>
  );
}
