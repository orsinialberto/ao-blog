import { supportedLocales } from "@/config/locales";

/**
 * The splash lives on <html data-splash>: "waiting" (page hidden, code loading), "drawing", then "drawn".
 * No attribute means no splash. What each state hides is in globals.css.
 */
export type SplashState = "waiting" | "drawing" | "drawn";

/** localStorage key: the homepage has already been drawn in front of this visitor. */
export const HOME_DRAWN_KEY = "home-drawn";

/** Dispatched on window when the pencil has finished the bay: the animated scene can start. */
export const BAY_DRAWN_EVENT = "bay-drawn";

/** If the code of the splash has not arrived by then, the page is shown without it. */
const PATIENCE_MS = 6000;

export const getSplashState = () => document.documentElement.dataset.splash as SplashState | undefined;

export function setSplashState(state: SplashState | undefined) {
  if (state) document.documentElement.dataset.splash = state;
  else delete document.documentElement.dataset.splash;
}

/** Gives up before the drawing has started: the page is as on any other visit. */
export function cancelSplash() {
  setSplashState(undefined);
  window.dispatchEvent(new Event(BAY_DRAWN_EVENT));
}

export const isSplashOn = () => getSplashState() === "waiting" || getSplashState() === "drawing";

/** Inline script, run before the first paint: only the homepage, only the first time, never under reduced motion. */
export const SPLASH_SCRIPT = `(function(){try{
var root=document.documentElement;
if(!/^\\/(${supportedLocales.join("|")})\\/?$/.test(location.pathname)||location.hash)return;
if(matchMedia("(prefers-reduced-motion: reduce)").matches||localStorage.getItem("${HOME_DRAWN_KEY}"))return;
root.dataset.splash="waiting";
setTimeout(function(){if(root.dataset.splash==="waiting"){delete root.dataset.splash;dispatchEvent(new Event("${BAY_DRAWN_EVENT}"))}},${PATIENCE_MS});
}catch(e){}})()`;
