import type { Moment, Point, Stroke } from "./handTimeline";
import { createSheet, layOver, wipe, type Sheet } from "./sheet";
import letterStrokes from "./strokes.json";

/** Points of a pen stroke in em, y down from the baseline, each with half the thickness of the letter there. */
type LetterStroke = [x: number, y: number, thickness: number][];

export type LetterSet = "title" | "hand" | "coordinates";

/** Made by scripts/letter-strokes.py from the fonts, for the texts of the hero only. */
const STROKES = letterStrokes as unknown as Record<LetterSet, Record<string, LetterStroke[]>>;

export interface Letter {
  char: string;
  /** Where its baseline starts in the window */
  x: number;
  y: number;
  em: number;
  font: string;
  colour: string;
  strokes: LetterStroke[];
  element: HTMLElement;
}

export interface Pen {
  /** In em: half the width of the line */
  brush: number;
  bend: number;
  /** Where a letter is thick the hand goes to and fro across it, as when hatching: one swing every `period` em */
  hatching?: { period: number; width: number };
}

const SAMPLE_EM = 0.012;
const ruler = () => document.createElement("canvas").getContext("2d")!;

/** The letters of a WigglyText, where they are on the page. */
export function lettersOf(text: HTMLElement, set: LetterSet): Letter[] {
  const measure = ruler();
  return [...text.querySelectorAll<HTMLElement>(".group\\/letter")].map((element) => {
    const char = element.textContent ?? "";
    const strokes = STROKES[set][char];
    if (!strokes) throw new Error(`Splash: no strokes for "${char}", run scripts/letter-strokes.py`);
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    measure.font = `${style.fontSize} ${style.fontFamily}`;
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = measure.measureText("x");
    return {
      char,
      x: box.left,
      y: box.top + (box.height - ascent - descent) / 2 + ascent,
      em: parseFloat(style.fontSize),
      font: style.fontFamily,
      colour: style.color,
      strokes,
      element,
    };
  });
}

function strokePoints(letter: Letter, stroke: LetterStroke, hatching: Pen["hatching"]): Point[] {
  const points: Point[] = [];
  let travelled = 0;
  stroke.forEach((from, i) => {
    const to = stroke[Math.min(i + 1, stroke.length - 1)];
    const before = stroke[Math.max(0, i - 1)];
    const length = Math.hypot(to[0] - before[0], to[1] - before[1]) || 1;
    const along = [(to[0] - before[0]) / length, (to[1] - before[1]) / length];
    const samples = i === stroke.length - 1 ? 1 : Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / SAMPLE_EM));
    for (let sample = 0; sample < samples; sample++) {
      const u = sample / samples;
      const thickness = from[2] + (to[2] - from[2]) * u;
      const side = hatching
        ? Math.sin((travelled / hatching.period) * 2 * Math.PI) * Math.max(0, thickness - 0.02) * hatching.width
        : 0;
      points.push([
        letter.x + (from[0] + (to[0] - from[0]) * u - along[1] * side - along[0] * side * 0.5) * letter.em,
        letter.y + (from[1] + (to[1] - from[1]) * u + along[0] * side - along[1] * side * 0.5) * letter.em,
      ]);
      travelled += SAMPLE_EM;
    }
  });
  return points;
}

export const strokesOf = (letters: Letter[], { brush, bend, hatching }: Pen): Stroke[] =>
  letters.flatMap((letter, group) =>
    letter.strokes.map((stroke) => ({
      points: strokePoints(letter, stroke, hatching),
      unit: letter.em,
      bend,
      brush: brush * letter.em,
      group,
    })),
  );

export interface Ink {
  font: string;
  colour: string;
  /** In pixels, from the place of the letter */
  shift: Point;
}

/** Shows each letter only where the tool has passed; a finished letter is laid down whole. */
export function createWriter(letters: Letter[], paper: Sheet, inkOf: (letter: Letter) => Ink) {
  const inks = letters.map(inkOf);
  const finished = createSheet();
  const trace = createSheet();
  const current = createSheet();
  let writing = -1;

  const write = (sheet: Sheet, index: number) => {
    const { em, char, x, y } = letters[index];
    const { font, colour, shift } = inks[index];
    sheet.font = `${em}px ${font}`;
    sheet.fillStyle = colour;
    sheet.fillText(char, x + shift[0], y + shift[1]);
  };
  const layDown = () => {
    if (writing >= 0) write(finished, writing);
    wipe(trace);
  };

  return {
    ink(stroke: Stroke, from: Moment, to: Moment) {
      if (stroke.group !== writing) {
        layDown();
        writing = stroke.group;
      }
      trace.lineWidth = stroke.brush * 2;
      trace.beginPath();
      trace.moveTo(from.x, from.y);
      trace.lineTo(to.x + 0.01, to.y);
      trace.stroke();
    },
    paint() {
      if (writing < 0) return;
      wipe(paper);
      layOver(paper, finished);
      wipe(current);
      layOver(current, trace);
      current.globalCompositeOperation = "source-in";
      write(current, writing);
      current.globalCompositeOperation = "source-over";
      layOver(paper, current);
    },
    finish() {
      layDown();
      writing = -1;
      wipe(paper);
      layOver(paper, finished);
    },
  };
}
