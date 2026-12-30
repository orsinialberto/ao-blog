"use client";

import { useEffect, useRef } from "react";
import { cancelSplash, getSplashState, setSplashState } from "./splashState";

/**
 * Starts the splash if SPLASH_SCRIPT asked for it, and ends it as soon as the visitor wants the page: "skip", a
 * scroll, a touch on the menu, the keyboard or a new window size. Its code is loaded only when it plays.
 */
export function HomeSplash({ skipLabel }: { skipLabel: string }) {
  const skipRef = useRef<HTMLButtonElement>(null);
  const stopRef = useRef<() => void>(undefined);

  useEffect(() => {
    if (getSplashState() !== "waiting") return () => setSplashState(undefined);

    const splash = new AbortController();
    const { signal } = splash;
    const stop = () => {
      splash.abort(new Error("Splash stopped"));
      if (getSplashState() === "waiting") cancelSplash();
    };
    stopRef.current = stop;

    const width = window.innerWidth;
    const menu = document.querySelector<HTMLElement>('[data-splash-part="menu"]');
    const isOnMenu = ({ clientX, clientY }: PointerEvent) =>
      [menu, ...(menu?.querySelectorAll("nav") ?? [])].some((element) => {
        const box = element?.getBoundingClientRect();
        return box && clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
      });
    window.addEventListener("scroll", stop, { signal, passive: true });
    window.addEventListener("resize", () => window.innerWidth !== width && stop(), { signal });
    window.addEventListener(
      "pointerdown",
      (event) => event.target !== skipRef.current && isOnMenu(event) && stop(),
      { signal },
    );
    window.addEventListener("focusin", (event) => event.target !== skipRef.current && stop(), { signal });

    import("./playSplash")
      .then(({ playSplash }) => (signal.aborted ? undefined : playSplash(signal)))
      .catch(console.error)
      .finally(() => signal.aborted || stop());
    return () => {
      // still waiting: React's development mode runs the effect twice, and the second one has to find it so
      splash.abort(new Error("Homepage left"));
      if (getSplashState() !== "waiting") setSplashState(undefined);
    };
  }, []);

  return (
    <button
      ref={skipRef}
      type="button"
      onClick={() => stopRef.current?.()}
      className="splash-skip fixed top-20 right-5 z-[70] px-3 py-2 font-hand text-2xl text-brand-muted hover:text-brand-primary md:right-8"
    >
      {skipLabel} ›
    </button>
  );
}
