import { coordinatesFont } from "@/config/heroFont";

interface HeroCaptionsProps {
  browse: string;
}

/** Bottom of the home hero: the place in the drawing and the invitation to scroll. On phones they stay above the menu. */
export function HeroCaptions({ browse }: HeroCaptionsProps) {
  return (
    <div data-splash-part="captions" className="pointer-events-none text-brand-muted">
      <p className="absolute bottom-24 left-4 font-hand text-base leading-tight md:bottom-8 md:left-8 md:text-xl">
        <span className={`${coordinatesFont.className} block text-[0.625rem] md:text-sm md:tracking-wider`}>
          20°54′ N · 107°05′ E
        </span>
        Ha Long Bay, Vietnam
      </p>
      <div className="absolute inset-x-0 bottom-28 flex flex-col items-center gap-2 font-hand text-lg leading-tight md:bottom-8 md:text-2xl">
        <p>{browse}</p>
        <svg aria-hidden viewBox="0 0 14 26" className="hero-arrow h-6 md:h-7" fill="currentColor">
          <path d="M6 0h2v19h6l-7 7-7-7h6z" />
        </svg>
      </div>
    </div>
  );
}
