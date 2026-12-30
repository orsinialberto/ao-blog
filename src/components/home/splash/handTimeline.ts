/** Turns pen strokes into the movement of a hand: strokes slowed down by bends and ends, and lifts between them. */

export type Point = [x: number, y: number];

export interface Stroke {
  points: Point[];
  /** Size of the writing, in the unit of the points: how long bends and lifts take */
  unit: number;
  /** How much a bend slows the hand down */
  bend: number;
  /** Half the width of the line */
  brush: number;
  /** What the stroke belongs to: a letter, a pass of the marker */
  group: number;
}

export interface Moment {
  time: number;
  x: number;
  y: number;
  /** 0 on the paper, 1 at the top of a lift */
  lift: number;
  stroke: number;
  touching: boolean;
  /** First point of its stroke */
  starts: boolean;
}

const LIFT_STEPS = 8;

const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function turnAt(before: Point, point: Point, after: Point) {
  const turn = Math.abs(
    Math.atan2(after[1] - point[1], after[0] - point[0]) - Math.atan2(point[1] - before[1], point[0] - before[0]),
  );
  return turn > Math.PI ? 2 * Math.PI - turn : turn;
}

/** Slower in the first and last eighth of a stroke. */
function endSlowdown(travelled: number, length: number) {
  const edge = Math.min(travelled, length - travelled) / length;
  return edge < 0.12 ? 1.7 - edge * 5.8 : 1;
}

export function handTimeline(strokes: Stroke[], from: Point): Moment[] {
  const moments: Moment[] = [];
  let time = 0;
  let last = from;

  strokes.forEach(({ points, unit, bend }, stroke) => {
    const [first] = points;
    const gap = distance(last, first);
    if (gap > unit * 0.03) {
      const duration = unit * 0.22 + gap * 0.32;
      for (let step = 1; step <= LIFT_STEPS; step++) {
        const u = step / LIFT_STEPS;
        const eased = u * u * (3 - 2 * u);
        moments.push({
          time: time + duration * u,
          x: last[0] + (first[0] - last[0]) * eased,
          y: last[1] + (first[1] - last[1]) * eased,
          lift: Math.sin(u * Math.PI),
          stroke,
          touching: false,
          starts: false,
        });
      }
      time += duration;
    }

    moments.push({ time, x: first[0], y: first[1], lift: 0, stroke, touching: true, starts: true });
    const length = points.slice(1).reduce((sum, point, i) => sum + distance(points[i], point), 0) || 1;
    let travelled = 0;
    for (let i = 1; i < points.length; i++) {
      const stretch = distance(points[i - 1], points[i]);
      const turn = i + 1 < points.length ? turnAt(points[i - 1], points[i], points[i + 1]) : 0;
      travelled += stretch;
      time += stretch * endSlowdown(travelled, length) + turn * unit * bend;
      moments.push({ time, x: points[i][0], y: points[i][1], lift: 0, stroke, touching: true, starts: false });
    }
    last = points[points.length - 1];
  });

  return moments;
}
