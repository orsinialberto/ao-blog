import { WigglyText } from "@/components/WigglyText";
import { coordinatesFont } from "@/config/heroFont";

interface HeroCaptionsProps {
  coordinates: string;
  place: string;
  browse: string;
}

/** Bottom of the home hero: the place in the drawing and the invitation to scroll. On phones they stay above the menu. */
export function HeroCaptions({ coordinates, place, browse }: HeroCaptionsProps) {
  return (
    <div className="pointer-events-none font-hand leading-tight text-brand-muted">
      <div className="absolute bottom-24 left-4 text-base leading-tight md:bottom-8 md:left-8 md:text-xl">
        <p data-splash-part="coordinates" className={`${coordinatesFont.className} text-[0.625rem] md:text-sm md:tracking-wider`}>
          <WigglyText text={coordinates} />
        </p>
        <p data-splash-part="place">
          <WigglyText text={place} />
        </p>
      </div>
      <div className="absolute inset-x-0 bottom-28 flex flex-col items-center gap-2 text-lg leading-tight md:bottom-8 md:text-2xl">
        <p data-splash-part="browse">
          <WigglyText text={browse} />
        </p>
        <div data-splash-part="arrow">
          <svg aria-hidden viewBox="0 0 14 26" className="hero-arrow h-6 md:h-7" fill="currentColor">
            <path d="M6 0h2v19h6l-7 7-7-7h6z" />
          </svg>
        </div>
      </div>
    </div>
  );
}
