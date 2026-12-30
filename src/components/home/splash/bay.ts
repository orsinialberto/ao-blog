import { noise } from "./clock";
import type { Point, Stroke } from "./handTimeline";
import type { Tool } from "./tools";

/** Size of the drawing (hero-sketch.jpg): everything below is measured on it. */
const WIDTH = 1376;
const HEIGHT = 768;

/** Outline of the mountains */
const RIDGE: Point[] = [[0, 262], [15, 246], [40, 244], [70, 262], [86, 298], [98, 353], [130, 368], [172, 388], [180, 370], [200, 353], [245, 353], [275, 383], [300, 372], [343, 385], [370, 366], [440, 362], [492, 380], [525, 358], [585, 365], [605, 380], [655, 372], [670, 345], [710, 319], [753, 347], [785, 315], [805, 305], [822, 315], [845, 382], [922, 385], [945, 325], [1000, 294], [1052, 318], [1085, 298], [1140, 345], [1165, 321], [1190, 328], [1222, 378], [1303, 385], [1325, 310], [WIDTH, 281]];

/** Where one mountain ends and the next begins, and how far down its foot is */
const MOUNTAINS = [
  { from: 0, to: 125, foot: 530 },
  { from: 125, to: 172, foot: 466 },
  { from: 172, to: 345, foot: 466 },
  { from: 345, to: 492, foot: 466 },
  { from: 492, to: 605, foot: 466 },
  { from: 605, to: 753, foot: 466 },
  { from: 753, to: 845, foot: 466 },
  { from: 845, to: 922, foot: 466 },
  { from: 922, to: 1052, foot: 488 },
  { from: 1052, to: 1140, foot: 488 },
  { from: 1140, to: 1225, foot: 466 },
  { from: 1225, to: 1303, foot: 466 },
  { from: 1303, to: 1376, foot: 600 },
];

const CLOUDS = [
  { from: 95, to: 540, y: 300, size: 17 },
  { from: 545, to: 850, y: 262, size: 19 },
  { from: 848, to: 1050, y: 228, size: 20 },
  { from: 1115, to: 1300, y: 250, size: 20 },
  { from: 1285, to: 1372, y: 170, size: 22 },
];

function ridgeAt(x: number) {
  const next = Math.max(1, RIDGE.findIndex(([ridgeX]) => ridgeX >= x));
  const [a, b] = [RIDGE[next - 1], RIDGE[next]];
  return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
}

type Sweep = Pick<Stroke, "points" | "brush" | "bend">;

function mountain({ from, to, foot }: (typeof MOUNTAINS)[number]): Sweep[] {
  const outline: Point[] = [];
  for (let x = from; x <= to; x += 6) outline.push([x, ridgeAt(x) + (noise(x) - 0.5) * 3]);
  const hatching: Point[] = [];
  for (let x = from + 8, n = 0; x < to + 26; x += 5.5, n++) {
    const top = ridgeAt(Math.min(to, x)) + 8;
    const down = 0.5 - 0.5 * Math.cos(n * 0.62);
    hatching.push([x - down * 26 + 10, top + (foot - top) * down * (0.86 + 0.14 * noise(n >> 3))]);
  }
  return [
    { points: outline, brush: 15, bend: 0.02 },
    { points: hatching, brush: 34, bend: 0.008 },
  ];
}

/** A row of loops */
function cloud({ from, to, y, size }: (typeof CLOUDS)[number]): Sweep {
  const steps = Math.round((to - from) / size / 1.7) * 8;
  const points = Array.from({ length: steps + 1 }, (_, i): Point => {
    const u = i / steps;
    const loop = (i / 8) * 2 * Math.PI;
    return [
      from + (to - from) * u + Math.sin(loop) * size * 0.9,
      y - Math.sin(u * Math.PI) * 26 - Math.abs(Math.cos(loop / 2)) * size * 1.2 + Math.sin(u * 9) * 6,
    ];
  });
  return { points, brush: 60, bend: 0.01 };
}

/** Rows of sweeps, wider towards the front, right to left on the odd ones */
function water(): Sweep[] {
  return Array.from({ length: 7 }, (_, row) => {
    const count = 5 - (row >> 1);
    const width = WIDTH / count;
    const backwards = row % 2 === 1;
    return Array.from({ length: count }, (_, i): Sweep => {
      const left = (backwards ? count - 1 - i : i) * width - 30;
      const points = Array.from({ length: 23 }, (_, step): Point => {
        const u = step / 22;
        const across = u < 0.62 ? u / 0.62 : 1 - ((u - 0.62) / 0.38) * 0.55;
        return [
          left + (backwards ? 1 - across : across) * (width + 60),
          486 + row * 42 + (u < 0.62 ? 0 : 15) + Math.sin(u * 9 + i) * 4 + (noise(row * 9 + i) - 0.5) * 12,
        ];
      });
      return { points, brush: 42, bend: 0.012 };
    });
  }).flat();
}

const createLayer = () => {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  return canvas.getContext("2d")!;
};

/** The pencil lines of the drawing, without its paper */
async function pencilLines(src: string) {
  const drawing = new Image();
  drawing.src = src;
  await drawing.decode();
  const lines = createLayer();
  lines.drawImage(drawing, 0, 0);
  const image = lines.getImageData(0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < image.data.length; i += 4) {
    const light = image.data[i];
    image.data[i] = image.data[i + 1] = image.data[i + 2] = 0;
    image.data[i + 3] = (240 - light) * 1.06;
  }
  lines.putImageData(image, 0, 0);
  return lines.canvas;
}

/** The sheet for the bay, exactly over the drawing of the page. */
export function createBaySheet() {
  const sheet = createLayer();
  sheet.canvas.className = "absolute inset-x-0 bottom-0 w-full aspect-[1376/768]";
  return sheet;
}

/**
 * Draws the bay into the faint, veiled scene of the page, so that it is as light as the finished one.
 * Each mountain is outlined and then hatched, then clouds in loops and water in sweeps.
 */
export async function drawBay(view: CanvasRenderingContext2D, src: string, pencil: Tool, duration: number) {
  const lines = await pencilLines(src);
  const trace = createLayer();
  trace.lineCap = trace.lineJoin = "round";

  const box = view.canvas.getBoundingClientRect();
  const scale = box.width / WIDTH;
  const sweeps = [...MOUNTAINS.flatMap(mountain), ...CLOUDS.map(cloud), ...water()];
  const strokes = sweeps.map(({ points, brush, bend }, group) => ({
    points: points.map(([x, y]): Point => [box.left + x * scale, box.top + y * scale]),
    unit: 120 * scale,
    brush,
    bend,
    group,
  }));

  await pencil.draw(
    strokes,
    duration,
    (stroke, from, to) => {
      trace.lineWidth = stroke.brush * 2;
      trace.beginPath();
      trace.moveTo((from.x - box.left) / scale, (from.y - box.top) / scale);
      trace.lineTo((to.x - box.left) / scale + 0.01, (to.y - box.top) / scale);
      trace.stroke();
    },
    () => {
      view.globalCompositeOperation = "copy";
      view.drawImage(trace.canvas, 0, 0);
      view.globalCompositeOperation = "source-in";
      view.drawImage(lines, 0, 0);
    },
  );
  view.globalCompositeOperation = "copy";
  view.drawImage(lines, 0, 0);
}
