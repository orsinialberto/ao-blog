"use client";

import { useEffect, useRef, type CSSProperties } from "react";

import { withBasePath } from "@/lib/paths";
import { startHeroScene } from "./heroSceneCanvas";
import { BAY_DRAWN_EVENT, isSplashOn } from "./splash/splashState";

/** Paths in the units of the drawing (1376×768): where a flock enters and leaves, and how often it comes by. */
const FLOCKS = [
  {
    style: { "--from": "-90px", "--to": "1470px", "--height": "205px", "--every": "46s", "--delay": "4s" },
    birds: [[0, 0, 1], [-24, -9, 0.8], [-27, 11, 0.85], [-50, -15, 0.7], [-55, 20, 0.72]],
  },
  {
    style: { "--from": "1450px", "--to": "-70px", "--height": "150px", "--every": "67s", "--delay": "24s" },
    birds: [[0, 0, 0.75], [21, -8, 0.62], [30, 9, 0.66]],
  },
];

/**
 * The bay behind the home title. The still drawing is always there; once the page has loaded, a canvas with the
 * same drawing in layers covers it and moves boats, clouds and water. During the splash it waits for the pencil to
 * finish the bay. Under reduced motion it stays still.
 */
export function HeroScene() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    const canvas = canvasRef.current;
    const hero = scene?.parentElement;
    if (!scene || !canvas || !hero) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let stop: (() => void) | undefined;
    const start = () => {
      stop = startHeroScene(canvas, hero);
    };
    if (isSplashOn()) window.addEventListener(BAY_DRAWN_EVENT, start, { once: true });
    else if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });

    const observer = new IntersectionObserver(([entry]) => {
      scene.toggleAttribute("data-resting", !entry.isIntersecting);
    });
    observer.observe(hero);

    return () => {
      window.removeEventListener("load", start);
      window.removeEventListener(BAY_DRAWN_EVENT, start);
      observer.disconnect();
      stop?.();
    };
  }, []);

  return (
    <div
      ref={sceneRef}
      aria-hidden
      data-splash-part="scene"
      className="pointer-events-none absolute inset-0 overflow-hidden opacity-30 mix-blend-multiply"
    >
      <div
        data-splash-part="bay"
        className="absolute inset-x-0 bottom-0 aspect-[1376/768] bg-size-[100%_100%]"
        style={{ backgroundImage: `url(${withBasePath("/images/hero-sketch.jpg")})` }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-1000 data-ready:opacity-100"
        />
        <svg viewBox="0 0 1376 768" className="absolute inset-0 h-full w-full" fill="none" stroke="#333" strokeWidth={1.5} strokeLinecap="round">
          {FLOCKS.map(({ style, birds }, flock) => (
            <g key={flock} className="hero-flock" style={style as CSSProperties}>
              {birds.map(([x, y, size], bird) => (
                <g key={bird} transform={`translate(${x} ${y}) scale(${size})`}>
                  <path
                    className="hero-bird"
                    style={{ "--flap": `${0.9 + ((bird * 7) % 5) * 0.09}s` } as CSSProperties}
                    d="M-13 -5C-9 -10 -4 -8 0 0C4 -9 10 -10 14 -6M-11 -5.5C-8 -8 -4 -6 -1 0"
                  />
                </g>
              ))}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
