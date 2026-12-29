import type { CSSProperties } from "react";

interface WigglyTextProps {
  text: string;
  /** Colours the letters one after the other, as with a marker (`.marker-letter` in globals.css) */
  coloured?: boolean;
}

/**
 * While a letter moves, Safari paints only what is inside its box, and some letters are wider than theirs
 * (the V of the hero title). The padding makes room for them, the negative margin gives the space back; the
 * hover stays on the parent, so that the enlarged boxes do not cover the letters next to them.
 */
const LETTER =
  "pointer-events-none -m-[0.25em] inline-block p-[0.25em] transition-transform duration-300 ease-out group-hover/letter:-translate-y-1 group-hover/letter:rotate-6 motion-reduce:transition-none";

/** Splits text into letters that jump slightly on hover. Screen readers get the full text. */
export function WigglyText({ text, coloured = false }: WigglyTextProps) {
  const words = text.split(" ");
  const lettersBefore = (wordIndex: number) => words.slice(0, wordIndex).join("").length;
  const marker = (char: string, position: number) =>
    coloured && {
      "data-letter": char,
      style: { "--turn": position / words.join("").length } as CSSProperties,
    };

  return (
    <span aria-label={text}>
      {words.map((word, wordIndex) => (
        <span key={wordIndex} aria-hidden>
          {wordIndex > 0 && " "}
          <span className="inline-block whitespace-nowrap">
            {Array.from(word).map((char, charIndex) => (
              <span key={charIndex} className="group/letter inline-block">
                <span
                  className={coloured ? `marker-letter ${LETTER}` : LETTER}
                  {...marker(char, lettersBefore(wordIndex) + charIndex)}
                >
                  {char}
                </span>
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
