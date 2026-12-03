import { quantize, snapStep } from "./view";

export type SnapGuide = { x1: number; y1: number; x2: number; y2: number };

export type SnapResult = {
  x: number;
  y: number;
  label: string;
  guides: SnapGuide[];
};

type Point = { id?: number; x: number; y: number };

const PIXEL = 14;

export function snapWorld(
  x: number,
  y: number,
  zoom: number,
  nodes: Point[],
  members: { i: number; j: number }[],
  ignore: number[] = [],
  anchor?: { x: number; y: number } | null,
): SnapResult {
  const tol = PIXEL / (68 * Math.max(zoom, 0.35));
  const step = snapStep(zoom);
  const others = nodes.filter((node) => node.id === undefined || !ignore.includes(node.id));
  const grid = { x: quantize(x, step), y: quantize(y, step) };

  let endpoint: Point | null = null;
  let endpointDistance = tol;
  for (const node of others) {
    const distance = Math.hypot(node.x - x, node.y - y);
    if (distance < endpointDistance) {
      endpointDistance = distance;
      endpoint = node;
    }
  }
  if (endpoint) {
    return { x: endpoint.x, y: endpoint.y, label: "끝점", guides: [] };
  }

  let midpoint: { x: number; y: number } | null = null;
  let midpointDistance = tol;
  for (const member of members) {
    const a = nodes.find((node) => node.id === member.i);
    const b = nodes.find((node) => node.id === member.j);
    if (!a || !b) continue;
    if (ignore.includes(a.id ?? -1) && ignore.includes(b.id ?? -1)) continue;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const distance = Math.hypot(mid.x - x, mid.y - y);
    if (distance < midpointDistance) {
      midpointDistance = distance;
      midpoint = mid;
    }
  }
  if (midpoint) {
    return {
      x: midpoint.x,
      y: midpoint.y,
      label: "중점",
      guides: [],
    };
  }

  let alignX: Point | null = null;
  let alignY: Point | null = null;
  let bestX = tol;
  let bestY = tol;
  for (const node of others) {
    const dx = Math.abs(node.x - x);
    const dy = Math.abs(node.y - y);
    if (dx < bestX) {
      bestX = dx;
      alignX = node;
    }
    if (dy < bestY) {
      bestY = dy;
      alignY = node;
    }
  }
  if (alignX && alignY) {
    return {
      x: alignX.x,
      y: alignY.y,
      label: "정렬",
      guides: [
        { x1: alignX.x, y1: alignX.y, x2: alignX.x, y2: alignY.y },
        { x1: alignY.x, y1: alignY.y, x2: alignX.x, y2: alignY.y },
      ],
    };
  }

  if (anchor) {
    const dx = x - anchor.x;
    const dy = y - anchor.y;
    const distance = Math.hypot(dx, dy);
    if (distance > tol) {
      const angle = Math.atan2(dy, dx);
      const increment = Math.PI / 12;
      const snapped = Math.round(angle / increment) * increment;
      if (Math.abs(snapped - angle) < (6 * Math.PI) / 180) {
        const length = Math.max(step, quantize(distance, step));
        const sx = anchor.x + Math.cos(snapped) * length;
        const sy = anchor.y + Math.sin(snapped) * length;
        return {
          x: sx,
          y: sy,
          label: "15°",
          guides: [{ x1: anchor.x, y1: anchor.y, x2: sx, y2: sy }],
        };
      }
    }
  }

  if (alignX || alignY) {
    const sx = alignX ? alignX.x : grid.x;
    const sy = alignY ? alignY.y : grid.y;
    const guides: SnapGuide[] = [];
    if (alignX) guides.push({ x1: alignX.x, y1: alignX.y, x2: sx, y2: sy });
    if (alignY) guides.push({ x1: alignY.x, y1: alignY.y, x2: sx, y2: sy });
    return { x: sx, y: sy, label: "정렬", guides };
  }

  return { x: grid.x, y: grid.y, label: "격자", guides: [] };
}
