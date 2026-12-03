export function BrokenMember({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const gap = Math.min(16, length * 0.18);
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return (
    <g>
      <line x1={x1} y1={y1} x2={mx - ux * gap} y2={my - uy * gap} stroke="#7f1d1d" strokeWidth="8" strokeLinecap="round" />
      <line x1={mx + ux * gap} y1={my + uy * gap} x2={x2} y2={y2} stroke="#7f1d1d" strokeWidth="8" strokeLinecap="round" />
      <text
        x={mx - uy * 16}
        y={my + ux * 16}
        textAnchor="middle"
        fontSize="13"
        fontWeight="800"
        fill="#7f1d1d"
        stroke="white"
        strokeWidth="4"
        paintOrder="stroke"
      >
        파괴
      </text>
    </g>
  );
}
