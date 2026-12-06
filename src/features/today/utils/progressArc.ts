// UI-thread worklets (plain functions in Jest); each helper comes before its callers, as worklets capture them on definition.
const CENTRE = 150;
const RADIUS = 135;

export type ArcPoint = { x: number; y: number };

function round(value: number) {
  'worklet';
  return Number(value.toFixed(2));
}

// A point on Today's arc, from its left end (0) over the top (0.5) to its right end (1), as the artboards place it.
export function arcPoint(fraction: number): ArcPoint {
  'worklet';
  const angle = Math.PI * (1 - fraction);
  return { x: CENTRE + RADIUS * Math.cos(angle), y: CENTRE - RADIUS * Math.sin(angle) };
}

// The point `arm` past arcPoint(fraction) along the arc's direction of travel; a negative arm goes back.
function along(fraction: number, arm: number) {
  'worklet';
  const angle = Math.PI * (1 - fraction);
  const point = arcPoint(fraction);
  return `${round(point.x + arm * Math.sin(angle))} ${round(point.y + arm * Math.cos(angle))}`;
}

function pointText(fraction: number) {
  'worklet';
  const point = arcPoint(fraction);
  return `${round(point.x)} ${round(point.y)}`;
}

// Two cubics from the left end to arcPoint(fraction); Android's arc command can start a hair off M and flatten the cap.
export function arcPath(fraction: number): string {
  'worklet';
  const half = fraction / 2;
  // The control arm that bends a cubic onto a circle over `half` of the arc (at most 90°, within 0.04 of it).
  const arm = (4 / 3) * Math.tan((Math.PI * half) / 4) * RADIUS;
  return `M15 150 C${along(0, arm)} ${along(half, -arm)} ${pointText(half)} C${along(half, arm)} ${along(fraction, -arm)} ${pointText(fraction)}`;
}
