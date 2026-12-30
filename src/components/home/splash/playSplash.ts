import { withBasePath } from "@/lib/paths";
import { restArm } from "../waveBear";
import { createBaySheet, drawBay } from "./bay";
import { createBear } from "./bear";
import { createClock } from "./clock";
import type { Point, Stroke } from "./handTimeline";
import { createWriter, lettersOf, strokesOf, type Letter, type LetterSet, type Pen } from "./lettering";
import { createSheet, layOver, wipe, type Sheet } from "./sheet";
import { BAY_DRAWN_EVENT, HOME_DRAWN_KEY, getSplashState, setSplashState } from "./splashState";
import { createTool, loadToolDrawings, type Tool } from "./tools";

const DURATION = { title: 5200, subtitle: 3000, byline: 260, name: 1700, bay: 8500, coordinates: 1300, place: 1400, browse: 1400, arrow: 450, colour: 4600, highlight: 1500 };
/** The bear reaches the stamp this long after the marker has finished */
const BEAR_AFTER_MARKER_MS = 350;

const TITLE_PEN: Pen = { brush: 0.075, bend: 0.012, hatching: { period: 0.17, width: 0.9 } };
const TEXT_PEN: Pen = { brush: 0.07, bend: 0.04 };
const TITLE_MARKER: Pen = { brush: 0.095, bend: 0.01, hatching: { period: 0.23, width: 1 } };

type Part = "scene" | "bay" | "title" | "subtitle" | "byline" | "name" | "stamp" | "bear" | "coordinates" | "place" | "browse" | "arrow" | "menu";

const partOf = (name: Part) => {
  const element = document.querySelector<HTMLElement>(`[data-splash-part="${name}"]`);
  if (!element) throw new Error(`Splash: no "${name}" on the page`);
  return element;
};

/** Lets globals.css show a part that was hidden, before the end of the splash */
const reveal = (element: HTMLElement, as = "drawn") => element.setAttribute("data-drawn", as);

function fullWindowLayer(className: string): Sheet {
  const sheet = createSheet();
  sheet.canvas.className = `splash-sheet ${className}`;
  sheet.canvas.setAttribute("aria-hidden", "true");
  document.body.append(sheet.canvas);
  return sheet;
}

/** The colour and the place that globals.css gives to the marker behind each letter */
function markerInk({ element }: Letter) {
  const style = getComputedStyle(element.firstElementChild!, "::before");
  const [x = 0, y = 0] = style.translate.split(" ").map(parseFloat);
  return { font: style.fontFamily, colour: style.color, shift: [x || 0, y || 0] as Point };
}

/** Down the shaft, then to and fro in the head: the ink stays inside the shape of the arrow */
async function drawArrow(arrow: HTMLElement, pencil: Tool, paper: Sheet) {
  const box = arrow.querySelector("svg")!.getBoundingClientRect();
  const scale = box.height / 26;
  const at = (points: Point[]) => points.map(([x, y]): Point => [box.left + x * scale, box.top + y * scale]);
  const lines = [at([[7, 0], [7, 24]]), at([[0, 19], [14, 19.5], [2.5, 21], [11, 22], [5, 23.5], [7, 26]])];
  const strokes = lines.map((points, group): Stroke => ({ points, unit: box.height, bend: 0.02, brush: 1.2 * scale, group }));

  paper.save();
  paper.translate(box.left, box.top);
  paper.scale(scale, scale);
  paper.clip(new Path2D(arrow.querySelector("path")!.getAttribute("d")!));
  paper.scale(1 / scale, 1 / scale);
  paper.translate(-box.left, -box.top);
  paper.strokeStyle = getComputedStyle(arrow).color;
  await pencil.draw(
    strokes,
    DURATION.arrow,
    ({ brush }, from, to) => {
      paper.lineWidth = brush * 2;
      paper.beginPath();
      paper.moveTo(from.x, from.y);
      paper.lineTo(to.x, to.y);
      paper.stroke();
    },
    () => {},
  );
  paper.restore();
}

/** Three passes over the name, each uncovering one of the strokes of HandHighlight */
async function highlightName(name: HTMLElement, marker: Tool, paper: Sheet) {
  const highlight = name.querySelector("svg")!;
  const box = highlight.parentElement!.getBoundingClientRect();
  const fill = getComputedStyle(highlight).fill;
  const shapes = [...highlight.querySelectorAll("path")].map((path) => ({
    path: new Path2D(path.getAttribute("d")!),
    alpha: Number(getComputedStyle(path).opacity),
    from: Infinity,
    to: -Infinity,
  }));
  const before = createSheet();
  layOver(before, paper);

  const passes = [0.46, 0.68, 0.7].map((height, group): Stroke => {
    const points = Array.from({ length: 21 }, (_, step): Point => {
      const u = group === 1 ? 1 - step / 20 : step / 20;
      return [box.left + box.width * (1.04 * u - 0.02), box.top + box.height * (height - 0.05 * u) + Math.sin(step * 0.7) * 1.2];
    });
    return { points, unit: box.height * 1.6, bend: 0.01, brush: 0, group };
  });

  await marker.draw(
    passes,
    DURATION.highlight,
    ({ group }, _, { x }) => {
      const shape = shapes[group];
      shape.from = Math.min(shape.from, x - 5);
      shape.to = Math.max(shape.to, x + 5);
    },
    () => {
      wipe(paper);
      layOver(paper, before);
      for (const { path, alpha, from, to } of shapes) {
        if (to < from) continue;
        paper.save();
        paper.beginPath();
        paper.rect(from, 0, to - from, window.innerHeight);
        paper.clip();
        // same place and tilt as HandHighlight
        paper.translate(box.left + box.width / 2, box.top + box.height / 2);
        paper.rotate(-Math.PI / 180);
        paper.scale((1.04 * box.width) / 300, box.height / 60);
        paper.translate(-150, -30);
        paper.globalAlpha = alpha;
        paper.globalCompositeOperation = "multiply";
        paper.fillStyle = fill;
        paper.fill(path);
        paper.restore();
      }
    },
  );
}

const fontsOf = (texts: HTMLElement[], title: HTMLElement) => {
  const faces = texts.map((text) => [getComputedStyle(text.querySelector(".group\\/letter")!).fontFamily, text.textContent ?? ""]);
  faces.push([getComputedStyle(title).getPropertyValue("--font-hero-fill"), title.textContent ?? ""]);
  return Promise.all(faces.map(([family, text]) => document.fonts.load(`40px ${family}`, text)));
};

async function draw(signal: AbortSignal, overlay: HTMLElement, layers: HTMLCanvasElement[]) {
  const [title, subtitle, byline, name] = (["title", "subtitle", "byline", "name"] as const).map(partOf);
  const [coordinates, place, browse, arrow] = (["coordinates", "place", "browse", "arrow"] as const).map(partOf);
  const scene = partOf("scene");
  const slot = partOf("bear");
  const [drawings] = await Promise.all([loadToolDrawings(), fontsOf([title, subtitle, byline, name, coordinates, place, browse], title)]);
  // the page got tired of waiting, or the visitor has moved on
  if (signal.aborted || getSplashState() !== "waiting" || window.scrollY > 0) return;
  setSplashState("drawing");
  localStorage.setItem(HOME_DRAWN_KEY, "1");

  const clock = createClock(signal);
  const pencilSheet = fullWindowLayer("splash-sheet-pencil");
  const markerSheet = fullWindowLayer("splash-sheet-marker");
  layers.push(pencilSheet.canvas, markerSheet.canvas);

  const pencil = createTool(drawings.pencil, overlay, clock, { x: window.innerWidth + 80, y: window.innerHeight * 0.2 });
  const bear = createBear({
    overlay,
    clock,
    hero: scene.parentElement!,
    stamp: partOf("stamp"),
    slot,
    greeter: slot.querySelector<HTMLElement>("[data-waving-bear]")!,
    reveal,
  });
  bear.loaded.catch(() => {});

  const write = async (text: HTMLElement, set: LetterSet, duration: number, pen: Pen) => {
    const letters = lettersOf(text, set);
    const writer = createWriter(letters, pencilSheet, ({ font, colour }) => ({ font, colour, shift: [0, 0] }));
    await pencil.draw(strokesOf(letters, pen), duration, writer.ink, writer.paint);
    reveal(text);
    wipe(pencilSheet);
  };
  await write(title, "title", DURATION.title, TITLE_PEN);
  await write(subtitle, "hand", DURATION.subtitle, TEXT_PEN);
  await write(byline, "hand", DURATION.byline, TEXT_PEN);
  await write(name, "hand", DURATION.name, TEXT_PEN);

  const bay = createBaySheet();
  scene.append(bay.canvas);
  layers.push(bay.canvas);
  await drawBay(bay, withBasePath("/images/hero-sketch.jpg"), pencil, DURATION.bay);
  // the still drawing of the page takes over, then the animated one
  reveal(partOf("bay"));
  bay.canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, fill: "both" });
  window.dispatchEvent(new Event(BAY_DRAWN_EVENT));

  if (arrow.getBoundingClientRect().bottom < window.innerHeight) {
    await write(coordinates, "coordinates", DURATION.coordinates, TEXT_PEN);
    await write(place, "hand", DURATION.place, TEXT_PEN);
    await write(browse, "hand", DURATION.browse, TEXT_PEN);
    await drawArrow(arrow, pencil, pencilSheet);
    wipe(pencilSheet);
  }
  // all drawn, or below a very low window
  [coordinates, place, browse, arrow].forEach((caption) => reveal(caption));
  pencil.putAway("20vw 30vh");

  await bear.loaded;
  const entrance = clock
    .wait(DURATION.colour + DURATION.highlight + BEAR_AFTER_MARKER_MS - bear.entranceMs)
    .then(bear.enter);
  entrance.catch(() => {});

  const marker = createTool(drawings.marker, overlay, clock, { x: window.innerWidth + 60, y: window.innerHeight * 0.1 });
  const letters = lettersOf(title, "title");
  const writer = createWriter(letters, markerSheet, markerInk);
  await marker.draw(strokesOf(letters, TITLE_MARKER), DURATION.colour, writer.ink, writer.paint);
  writer.finish();
  await highlightName(name, marker, markerSheet);
  reveal(title, "coloured");
  reveal(name, "highlighted");
  markerSheet.canvas.remove();
  marker.putAway("25vw -20vh");

  await entrance;
  await bear.pressStamp();
  reveal(partOf("menu"));
  await bear.walkToPlace();
  await bear.turnAndWave();
}

/** Leaves the homepage as it always is, whatever point the drawing had reached. */
function cleanUp(overlay: HTMLElement, layers: HTMLCanvasElement[]) {
  if (getSplashState()) setSplashState("drawn");
  overlay.remove();
  layers.forEach((canvas) => canvas.remove());
  document.querySelectorAll("[data-drawn]").forEach((element) => element.removeAttribute("data-drawn"));
  const greeter = document.querySelector<HTMLElement>("[data-waving-bear]");
  if (greeter) {
    greeter.style.transform = greeter.style.opacity = "";
    restArm(greeter);
  }
  window.dispatchEvent(new Event(BAY_DRAWN_EVENT));
}

/**
 * Draws the homepage in front of the visitor, on the real page: every part is in its place but hidden, and is shown
 * when the pencil, the marker or the bear has done it. Ends at once when the signal is aborted.
 */
export async function playSplash(signal: AbortSignal) {
  const overlay = document.createElement("div");
  overlay.className = "splash-overlay";
  overlay.setAttribute("aria-hidden", "true");
  document.body.append(overlay);
  const layers: HTMLCanvasElement[] = [];
  const stop = () => cleanUp(overlay, layers);
  signal.addEventListener("abort", stop, { once: true });
  try {
    await draw(signal, overlay, layers);
  } catch (error) {
    if (!signal.aborted) console.error(error);
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
