export type Point = { x: number; y: number };

/** Tangents that never overshoot (Fritsch–Carlson), so a curve shows no price higher or lower than one really reported. */
function tangents(points: Point[]) {
  const slope = points.slice(1).map((point, index) => (point.y - points[index].y) / (point.x - points[index].x));
  return points.map((_, index) => {
    const before = slope[index - 1], after = slope[index];
    if (before === undefined || after === undefined) return before ?? after ?? 0;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
}

/** An SVG path through every point, left to right. */
export function curve(points: Point[]) {
  const m = tangents(points);
  return points.map((point, index) => {
    if (!index) return `M${point.x.toFixed(1)},${point.y.toFixed(1)}`;
    const last = points[index - 1], third = (point.x - last.x) / 3;
    return `C${(last.x + third).toFixed(1)},${(last.y + m[index - 1] * third).toFixed(1)} ${(point.x - third).toFixed(1)},${(point.y - m[index] * third).toFixed(1)} ${point.x.toFixed(1)},${point.y.toFixed(1)}`;
  }).join("");
}
