# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start dev server (localhost:3000)
npm run build    # Static export to /out (Next.js output: 'export')
npm run lint     # ESLint
npm test         # Node built-in test runner (src/**/*.test.ts)
```

Pure logic modules have `*.test.ts` files run by Node's built-in runner; they must not import anything.

## Architecture

A personal travel blog built with **Next.js 16** (static export), **TypeScript**, **Tailwind CSS**, and **React 19**. All pages are statically generated at build time. `trailingSlash: true` is set — all URLs end with `/`.

### Routing and i18n

Routes live under `src/app/[locale]/`. Supported locales are `it` (default) and `en`, defined in `src/config/locales.ts`. Every page receives a `locale` param from the URL.

- Server components use `getTranslations(locale)` from `src/i18n/` for UI strings.
- UI strings live in `src/i18n/messages/it.json` and `en.json`.
- Navigation links use `createLocalizedPath()` from `src/lib/i18n/routing.ts` to prepend the locale segment.
- The `LocalizedLink` component wraps `next/link` with locale awareness.

Every `[locale]/[slug]/page.tsx` must export `generateStaticParams` that iterates all locales × all slugs (see `src/app/[locale]/viaggi/[slug]/page.tsx` for the pattern).

### Content

Travel entries are Markdown files in `src/content/travels/`. Naming convention:
- `[slug].md` → Italian (default)
- `[slug].en.md` → English

**Translated fields** (localized per file): `title`, `description`, `content`, `duration`, `map.points[].description`.

**Common fields** (identical across language files): `slug`, `date`, `endDate`, `coverImage`, `tags`, `location`, `coords`, `album` (slug of a gallery album, see Gallery), `heroImage`, `totalKilometers`, `timeline[].city/km/gpx`, `map.gpx/kml/kmz/points[].name/lat/lng/kind`.

Parsing and caching logic is in `src/lib/travels.ts`. In-memory cache (`travelCache`) is keyed by locale and populated lazily.

Mandatory frontmatter fields: `title`, `date`, `description`, `coverImage`, `heroImage` (light B/W sketch behind the detail-page title). Missing any of these throws at build time.

#### Image mosaic in Markdown content

Consecutive inline images in the Markdown body are automatically grouped into mosaic layouts by `wrapImageMosaics()` in `src/lib/travels.ts`:
- 1 image → `img-mosaic-single`
- 2 images → `img-mosaic-pair`
- 3+ images → `img-mosaic-trio` (top row 2, overflow below)

### Continent filter

The `/viaggi` archive filters by continent tags, validated against `src/config/continents.ts` (`isContinentTag`, used in `TravelsListClient.tsx`).

### Map components

Maps use **MapLibre GL** + **react-map-gl**, which require browser APIs. The pattern used throughout:
- `*Client.tsx` — the actual MapLibre component (e.g. `src/components/map/TravelDetailMapClient.tsx`)
- `*Lazy.tsx` — wraps the client component with `next/dynamic` + `ssr: false` (e.g. `TravelDetailMapLazy.tsx`)
- Server component imports only the `*Lazy` wrapper

GPX/KMZ/KML track files live in `public/tracks/` and are served as static assets. URLs are resolved via `src/lib/trackFileUrl.ts` and parsed client-side in `src/lib/gpxTrackClient.ts`. If a `timeline` has per-day `gpx` fields, they are collected into `map.gpxSegments` automatically in `parseTravelFromFile`.

### On the road

`/[locale]/on-the-road/` is a macOS Maps-style window (`src/components/maps/`): a full-bleed MapLibre map with floating panels (saved places, routes, passes, info carousel of bikes).

- State lives in the URL: `?view=`, `?route=`, `?place=`. With a static export there is no server-side `searchParams`, so `MapsPanels` and `MapCanvas` read them client-side with `useSearchParams`; unknown values mean "nothing selected". `config/on-the-road-nav.ts` is the list and allow-list of views.
- **`MapCanvas` must never remount:** it is the first child of `MapsWindow`, has its own `Suspense`, no `key`, and no prop derived from the URL. It imports `maplibre-gl` lazily inside its effect, so hooks that need the library take it as an argument.
- MapLibre's worker is copied out of `node_modules` into `public/maplibre/` by `scripts/copy-maplibre-worker.mjs` (run at `predev`/`prebuild`; the folder is gitignored and ignored by eslint) and both `MapCanvas` and `TravelDetailMapClient.tsx` call `setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')` (the two must stay identical). Without it Turbopack breaks the worker URL and the map is half drawn (no vector tiles, no tracks).
- Tiles come from OpenFreeMap (`src/config/map.ts`), no API key. The OSM/OpenFreeMap attribution must stay visible. If the map fails before first load, a translated `mapError` line replaces it.
- Routes live in `src/data/routes/` (one module per trip, `satisfies Route`, coordinates `[lon, lat]`, registered in `index.ts`). **Adding a trip**: `npm run track:import <file> <slug>` writes `<slug>.track.json` (simplified), then write `<slug>.ts` (`trackFrom()`, `slug`, `km`, `places`), add one import in `index.ts`, and add `onTheRoad.routes.<slug>` to **both** `it.json` and `en.json`. Routes and bikes are typed `Record<string, ...>`, so the compiler cannot see a missing translation; `assertOnTheRoadTranslations()` (`src/components/maps/assertTranslations.ts`, called from the page's `generateStaticParams`) fails the build naming the missing key and locale.
- Bikes for the Info carousel are in `src/config/bikes.ts`; each needs `onTheRoad.bikes.<id>.{name,caption,text}` in both message files.
- Message strings use `{km}`, `{m}`, `{name}` placeholders, substituted by `fill()` in `src/components/maps/format.ts`.
- Styles are at the end of `src/app/globals.css`; MapLibre overrides are scoped under `.maps-window` so `TravelDetailMapClient` is unaffected. Tailwind 4 is loaded with `@config` (`tailwind.config.ts` is kept) plus `@utility container`.

### Gallery

`/[locale]/galleria/` is a film-roll index (`src/components/gallery/RollCard.tsx`); `/[locale]/galleria/[slug]/` is an album page (`FilmSheet.tsx`: serpentine film ribbon on hover/drag, `?foto=` opens the lightbox, read client-side like the On the road params; frames left empty at the end of the ribbon show one of the bears in `public/images/galleria/film-bears/`). The homepage shows `GalleryHomeSection.tsx` with a swinging polaroid `Clothesline.tsx` linking to the gallery.

- Albums are independent of travels: each is an entry in `src/data/albums.ts` (`slug`, `date`, `title` and `shortTitle` per locale), `label` (the drawing on the roll's canister: a 342×891 file in `public/images/galleria/labels/`, logos centred on paper, flags and landscapes cropped full-bleed) and `folder`, a Cloudinary folder whose images are listed at build time and sorted by file name (prefix file names with numbers to choose the order). `emblem` (the same drawing, uncropped, in `public/images/galleria/emblems/`, its paper levelled to white) is shown washed out behind the title of the album page; with `emblemIsTitle` (a logo that already spells the name) it is shown alone and the written title is hidden. A travel shows an album in its gallery tab with `album: <slug>` in its frontmatter; an unknown slug throws at build time. Data comes from `src/lib/gallery.ts` (async).
- Folders are listed by `src/lib/cloudinaryFolder.ts` through the Cloudinary Admin API, so the build needs `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` (`.env.local` locally, repository secrets in `deploy.yml`). Missing credentials or an empty folder fail the build. New photos in a folder appear at the next build.
- Pure logic lives in `src/lib/galleryLogic.ts` and `src/lib/clotheslineGeometry.ts`, covered by `npm test` (node test runner).
- Drawings are in `public/images/galleria/`. Positions inside them (frame windows, label, polaroid pegs) are measured on the pixels and stored in `src/config/galleryDrawings.ts`. **When a drawing changes, re-measure the constants on the pixels**, do not adjust by eye.
- `film-strip.webp` (transparent, 4 frames; preloaded by the album page, since it is a CSS background): its two middle frames alternate as tiles by slot parity; tile B is stretched to tile A's width (`FILM_TILE`).

### Images

Images are hosted on Cloudinary. Use `optimizeCloudinaryUrl()` from `src/lib/imageOptimization.ts` when rendering cover images. `next/image` is configured with `unoptimized: true` (required for static export).

### Home hero

`HeroScene.tsx` keeps the still drawing (`hero-sketch.jpg`) and, after the page has loaded, covers it with a WebGL canvas (`heroSceneCanvas.ts`) that moves the same drawing in layers (`public/images/hero/`). A new drawing needs new layers and positions. The title is coloured by `hero-title-fill.woff2`, which holds only the letters of the two current titles (see `src/config/heroFont.ts`).

`HeroCaptions.tsx` holds the place shown in the drawing (its font has only digits, `° ′ ·` and N S E W) and the invitation to scroll. A new drawing needs a new place there.

### Home splash

On the first visit to the homepage (`src/components/home/splash/`) a pencil writes and draws the hero, a marker colours it, and the bear walks in, stamps and waves. It works on the real page, not on a copy.

- `SPLASH_SCRIPT` (inline in the layout) decides before the first paint and sets `<html data-splash>`; `globals.css` hides every `[data-splash-part]` until the script marks it `data-drawn`. Ending the splash (skip, scroll, menu, keyboard, resize) only means changing that attribute and removing the overlays. The code is loaded by `HomeSplash.tsx` only when it plays; if it does not arrive in 6 seconds the page is shown without it.
- It plays once per browser (`localStorage` key `home-drawn`, listed in the privacy page). To see it again, use a private window.
- **When the title, subtitle or byline of the hero changes**, run `scripts/hero-title-fill.py` (title only) and `scripts/letter-strokes.py`: `strokes.json` holds the pen strokes of those letters only, and `npm test` fails if one is missing.
- The bear (`src/config/travellerBear.ts`, `public/images/bears/traveller/`) is a paper puppet: pieces on the same canvas that turn on joints measured on the pixels. `WavingBear.tsx` is the one that stays on the page.

### Development principles

- Keep it simple — avoid overengineering.
- Remove unused code.
- Write code that is easy to read, not clever.
- Prefer clarity over optimization.
- Fail fast and loudly.
- Keep functions small and focused.
