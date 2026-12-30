import type { Clock } from "./clock";
import { handTimeline, type Moment, type Stroke } from "./handTimeline";

/** Both tools lie from the bottom left corner, where the tip is, to the top right one. */
const PENCIL = `<g transform="translate(0 200) rotate(-45)"><path d="M0 0 14-5V5Z" fill="#222"/><path d="M14-5 46-15V15L14 5Z" fill="#ecd3ab" stroke="#333"/><path d="M46-15H215V15H46Z" fill="#2d6b4a" stroke="#222"/><path d="M46-5H215M46 5H215" stroke="#173124"/><path d="M215-15h16v30h-16z" fill="#bbb" stroke="#333"/><path d="M231-15h14q8 15 0 30h-14z" fill="#d99a8f" stroke="#333"/></g>`;
const MARKER = `<g transform="translate(0 200) rotate(-45)" stroke="#222"><path d="M0-3 16-9V9L0 6Z" fill="#3f8a60"/><path d="M16-12 38-17V17L16 12Z" fill="#e9e9e4"/><path d="M38-21H178V21H38Z" fill="#f7f6f1"/><path d="M60-21H150V21H60Z" fill="#86bd9a"/><path d="M178-21h48q8 21 0 42h-48z" fill="#79b38f"/></g>`;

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
export function createTool(kind: "pencil" | "marker", overlay: HTMLElement, clock: Clock, start: { x: number; y: number }): Tool {
  overlay.insertAdjacentHTML(
    "beforeend",
    `<svg class="splash-tool" viewBox="0 0 200 200">${kind === "pencil" ? PENCIL : MARKER}</svg>`,
  );
  const element = overlay.lastElementChild as SVGElement;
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
