interface WigglyTextProps {
  text: string;
}

/**
 * While a letter moves, Safari paints only what is inside its box, and some letters are wider than theirs
 * (the V of the hero title). The padding makes room for them, the negative margin gives the space back; the
 * hover stays on the parent, so that the enlarged boxes do not cover the letters next to them.
 */
const LETTER =
  "pointer-events-none -m-[0.25em] inline-block p-[0.25em] transition-transform duration-300 ease-out group-hover/letter:-translate-y-1 group-hover/letter:rotate-6 motion-reduce:transition-none";

/** Splits text into letters that jump slightly on hover. Screen readers get the full text. */
export function WigglyText({ text }: WigglyTextProps) {
  const words = text.split(" ");

  return (
    <span aria-label={text}>
      {words.map((word, wordIndex) => (
        <span key={wordIndex} aria-hidden>
          {wordIndex > 0 && " "}
          <span className="inline-block whitespace-nowrap">
            {Array.from(word).map((char, charIndex) => (
              <span key={charIndex} className="group/letter inline-block">
                <span className={LETTER}>{char}</span>
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
