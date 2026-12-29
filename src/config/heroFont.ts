import localFont from "next/font/local";

/**
 * Titles of the heroes: Fredericka the Great, the latin file of Google Fonts. Self-hosted like the other
 * handwritten font, because next/font/google has no fallback metrics for it. In a module of its own, so that
 * only the pages with a hero preload it: its letters are detailed drawings and the file is heavy.
 */
export const heroFont = localFont({
  src: "../assets/fonts/fredericka-the-great-latin.woff2",
  weight: "400",
  display: "swap",
  preload: true,
});
