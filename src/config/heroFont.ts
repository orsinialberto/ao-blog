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

/**
 * The same letters filled in, without the pencil strokes inside: the marker that colours the home title. Made from
 * the font above (outer outlines and holes only) with just the letters of "Diario di Viaggio" and "Travel Journal":
 * a new title needs new letters here. Renamed, as the licence of the original asks (SIL Open Font License 1.1).
 */
export const heroFillFont = localFont({
  src: "../assets/fonts/hero-title-fill.woff2",
  weight: "400",
  display: "block",
  variable: "--font-hero-fill",
  adjustFontFallback: false,
});

/** Coordinates under the home drawing: Red Hat Mono Light (SIL Open Font License 1.1), only digits, ° ′ · and N S E W. */
export const coordinatesFont = localFont({
  src: "../assets/fonts/red-hat-mono-coordinates.woff2",
  weight: "300",
  display: "swap",
  preload: false,
});
