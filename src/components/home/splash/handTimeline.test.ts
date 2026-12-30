import assert from "node:assert/strict";
import { test } from "node:test";
import { handTimeline, type Stroke } from "./handTimeline.ts";

const stroke = (points: Stroke["points"]): Stroke => ({ points, unit: 100, bend: 0.04, brush: 5, group: 0 });
const duration = (points: Stroke["points"]) => {
  const moments = handTimeline([stroke(points)], points[0]);
  return moments[moments.length - 1].time;
};

test("the tool passes through every point, in order and in time", () => {
  const moments = handTimeline([stroke([[0, 0], [50, 0], [50, 50]])], [0, 0]);
  assert.deepEqual(moments.map(({ x, y }) => [x, y]), [[0, 0], [50, 0], [50, 50]]);
  assert.ok(moments.every(({ time }, i) => i === 0 || time > moments[i - 1].time));
});

test("the tool is lifted between two strokes, and only there", () => {
  const moments = handTimeline([stroke([[0, 0], [50, 0]]), stroke([[80, 40], [90, 40]])], [0, 0]);
  const lifted = moments.filter(({ touching }) => !touching);
  assert.ok(lifted.length > 0);
  assert.ok(Math.max(...lifted.map(({ lift }) => lift)) > 0.9);
  assert.ok(moments.filter(({ touching }) => touching).every(({ lift }) => lift === 0));
  assert.equal(moments.filter(({ starts }) => starts).length, 2);
});

test("a bend takes longer than a straight line of the same length", () => {
  assert.ok(duration([[0, 0], [50, 0], [50, 50]]) > duration([[0, 0], [50, 0], [100, 0]]));
});
