/** 1-bit / 2-color pixel icons drawn on a small grid with crisp edges (contracts/ui-design.md). */
const ICONS = {
  heart: [
    '.XX...XX.',
    'XXXX.XXXX',
    'XXXXXXXXX',
    'XXXXXXXXX',
    '.XXXXXXX.',
    '..XXXXX..',
    '...XXX...',
    '....X....',
  ],
  'heart-outline': [
    '.XX...XX.',
    'X..X.X..X',
    'X...X...X',
    'X.......X',
    '.X.....X.',
    '..X...X..',
    '...X.X...',
    '....X....',
  ],
} as const;

export type IconName = keyof typeof ICONS;

interface Props {
  name: IconName;
  className?: string;
  fill: string;
}

export function PixelIcon({ name, className, fill }: Props) {
  const rows = ICONS[name];
  const w = rows[0]?.length ?? 0;
  const h = rows.length;
  const rects: JSX.Element[] = [];
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === 'X') rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />);
    }),
  );
  return (
    <svg
      className={className}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      fill={fill}
    >
      {rects}
    </svg>
  );
}
