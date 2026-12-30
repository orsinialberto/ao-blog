import { withBasePath } from "@/lib/paths";
import type { Clock } from "./clock";
import { handTimeline, type Moment, type Stroke } from "./handTimeline";

/**
 * Drawings lying flat with the tip on the left. `tip` is where the line comes out (for the marker, the middle of
 * the slanted edge) as a fraction of the drawing, measured on its pixels; `length` is in sizes of .splash-tool.
 */
const DRAWINGS = {
  pencil: { src: "/images/splash/pencil.webp", tip: { x: 0, y: 31 / 62 }, length: 1.6 },
  marker: { src: "/images/splash/marker.webp", tip: { x: 10 / 800, y: 61 / 120 }, length: 1.35 },
};

type ToolName = keyof typeof DRAWINGS;

/** The drawing of a tool, held like a pen: turned around its tip, which is the bottom left corner of .splash-tool */
async function loadDrawing(name: ToolName) {
  const { src, tip, length } = DRAWINGS[name];
  const image = new Image();
  image.src = withBasePath(src);
  await image.decode();
  image.style.width = `${length * 100}%`;
  image.style.transformOrigin = `${tip.x * 100}% ${tip.y * 100}%`;
  image.style.transform = `translate(${-tip.x * 100}%, ${-tip.y * 100}%) rotate(-45deg)`;
  return image;
}

export async function loadToolDrawings() {
  const [pencil, marker] = await Promise.all([loadDrawing("pencil"), loadDrawing("marker")]);
  return { pencil, marker };
}

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

export interface Tool {
  /** Moves along the strokes. `ink` gets each new point on the paper, `paint` runs once per frame. */
  draw: (
    strokes: Stroke[],
    duration: number,
    ink: (stroke: Stroke, from: Moment, to: Moment) => void,
    paint: () => void,
  ) => Promise<void>;
  putAway: (towards: string) => void;
}

/** A pencil or a marker held by an unseen hand: the wrist follows the tip a little later, so the tool leans. */
export function createTool(drawing: HTMLImageElement, overlay: HTMLElement, clock: Clock, start: { x: number; y: number }): Tool {
  const element = document.createElement("div");
  element.className = "splash-tool";
  element.append(drawing);
  overlay.append(element);
  element.style.transform = "translate(-100vw, -100vh)";
  const height = element.clientHeight;
  const tip = { ...start };
  const wrist = { ...start, lift: 0 };

  const place = (x: number, y: number, lift: number, elapsed: number) => {
    const follow = 1 - Math.exp(-elapsed / 170);
    wrist.x += (x - wrist.x) * follow;
    wrist.y += (y - wrist.y) * follow;
    wrist.lift += (lift - wrist.lift) * (1 - Math.exp(-elapsed / 45));
    const reachX = clamp((x - wrist.x) / (height * 0.45));
    const reachY = clamp((y - wrist.y) / (height * 0.45));
    tip.x = x;
    tip.y = y;
    element.style.transform = `translate(${x + wrist.lift * 5}px, ${y - height - wrist.lift * 11}px) rotate(${-reachX * 13 - reachY * 17 + wrist.lift * 3}deg) scale(${1 + wrist.lift * 0.035}, ${1 - reachY * 0.06 + wrist.lift * 0.035})`;
  };

  return {
    async draw(strokes, duration, ink, paint) {
      const moments = handTimeline(strokes, [tip.x, tip.y]);
      const end = moments[moments.length - 1].time;
      let next = 0;
      let previous = moments[0];
      await clock.run(duration, (progress, elapsed) => {
        const now = progress * end;
        while (next < moments.length && moments[next].time <= now) {
          const moment = moments[next++];
          if (moment.touching) ink(strokes[moment.stroke], moment.starts ? moment : previous, moment);
          previous = moment;
        }
        const target = moments[next];
        const between = target && target.time > previous.time ? (now - previous.time) / (target.time - previous.time) : 0;
        const towards = target ?? previous;
        place(
          previous.x + (towards.x - previous.x) * between,
          previous.y + (towards.y - previous.y) * between,
          previous.lift + (towards.lift - previous.lift) * between,
          elapsed,
        );
        paint();
      });
    },
    putAway(towards) {
      element
        .animate([{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: towards }], { duration: 500, easing: "ease-in", fill: "both" })
        .finished.then(() => element.remove(), () => {});
    },
  };
}
