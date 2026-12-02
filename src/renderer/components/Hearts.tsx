/** Grid-detection confidence shown as 5 pixel hearts (FR-004). */
import { PixelIcon } from '../assets/icons/PixelIcon';

export const HEART_COUNT = 5;

export function filledHearts(confidence: number): number {
  const c = Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0;
  return Math.round(c * HEART_COUNT);
}

export function Hearts({ confidence }: { confidence: number }) {
  const filled = filledHearts(confidence);
  return (
    <div
      className="hearts"
      data-testid="hearts"
      role="img"
      aria-label={`GRID CONFIDENCE ${filled} OF ${HEART_COUNT}`}
    >
      {Array.from({ length: HEART_COUNT }, (_, i) => (
        <span key={i} data-filled={i < filled ? 'true' : 'false'}>
          <PixelIcon
            name={i < filled ? 'heart' : 'heart-outline'}
            className="heart"
            fill="var(--accent)"
          />
        </span>
      ))}
    </div>
  );
}
