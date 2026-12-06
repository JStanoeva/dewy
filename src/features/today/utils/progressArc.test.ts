import { arcPath, arcPoint, type ArcPoint } from '@/features/today/utils/progressArc';

// The path's points in order: the M point, then each C's two controls and its end.
function pointsOf(path: string): ArcPoint[] {
  const numbers = (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const points: ArcPoint[] = [];
  for (let index = 0; index < numbers.length; index += 2) {
    points.push({ x: numbers[index], y: numbers[index + 1] });
  }
  return points;
}

function cubicAt([p0, p1, p2, p3]: ArcPoint[], t: number): ArcPoint {
  const u = 1 - t;
  const blend = (a: number, b: number, c: number, d: number) =>
    u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return { x: blend(p0.x, p1.x, p2.x, p3.x), y: blend(p0.y, p1.y, p2.y, p3.y) };
}

describe('arcPoint', () => {
  it('matches the artboards at both ends and the top', () => {
    expect(arcPoint(0).x).toBeCloseTo(15);
    expect(arcPoint(0).y).toBeCloseTo(150);
    expect(arcPoint(0.5).x).toBeCloseTo(150);
    expect(arcPoint(0.5).y).toBeCloseTo(15);
    expect(arcPoint(1).x).toBeCloseTo(285);
    expect(arcPoint(1).y).toBeCloseTo(150);
  });

  it('puts 2 of 5 at 40% of the way round', () => {
    expect(arcPoint(0.4).x).toBeCloseTo(108.28, 2);
    expect(arcPoint(0.4).y).toBeCloseTo(21.61, 2);
  });
});

describe('arcPath', () => {
  // An arc command lets Android start the line a hair off its M point, which flattened the round cap mid-glide.
  it('leaves the left end straight up, drawn with curves only', () => {
    for (const fraction of [0.2, 0.5, 5 / 6, 1]) {
      const path = arcPath(fraction);
      expect(path).toMatch(/^M15 150 C/);
      expect(path).not.toMatch(/A/);
      const [, firstControl] = pointsOf(path);
      expect(firstControl.x).toBe(15);
      expect(firstControl.y).toBeLessThan(150);
    }
  });

  it('stays on the circle and ends at the progress point', () => {
    for (const fraction of [0.1, 0.4, 0.5, 5 / 6, 0.999, 1]) {
      const points = pointsOf(arcPath(fraction));
      expect(points).toHaveLength(7);
      for (const curve of [points.slice(0, 4), points.slice(3, 7)]) {
        for (let step = 0; step <= 20; step++) {
          const point = cubicAt(curve, step / 20);
          expect(Math.hypot(point.x - 150, point.y - 150)).toBeCloseTo(135, 1);
        }
      }
      expect(points[6].x).toBeCloseTo(arcPoint(fraction).x, 2);
      expect(points[6].y).toBeCloseTo(arcPoint(fraction).y, 2);
    }
  });
});
