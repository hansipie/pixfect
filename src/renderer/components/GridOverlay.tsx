/** Draws the grid cuts over the ORIGINAL pane at the current zoom (FR-015). */
interface Props {
  cutsX: number[];
  cutsY: number[];
  width: number;
  height: number;
  scale: number;
}

export function GridOverlay({ cutsX, cutsY, width, height, scale }: Props) {
  const w = width * scale;
  const h = height * scale;
  return (
    <svg
      data-testid="grid-overlay"
      width={w}
      height={h}
      style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <g stroke="var(--accent)" strokeOpacity={0.75} strokeWidth={1}>
        {cutsX.map((c) => (
          <line key={`x${c}`} x1={c * scale} y1={0} x2={c * scale} y2={h} />
        ))}
        {cutsY.map((c) => (
          <line key={`y${c}`} x1={0} y1={c * scale} x2={w} y2={c * scale} />
        ))}
      </g>
    </svg>
  );
}
