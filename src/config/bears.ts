import { TRAVELLER, TRAVELLER_SIZE } from "./travellerBear";

// Mascot illustrations for the home page and travel stories (public/images/bears/). Sizes are the intrinsic pixel size of each file.
export const BEARS = {
  // body of the bear of the home hero; its arm is made of separate pieces (WavingBear)
  wave: { src: TRAVELLER.wave.body, ...TRAVELLER_SIZE },
  rest: { src: "/images/bears/bear-rest.webp", width: 754, height: 507 },
  hiker: { src: "/images/bears/bear-hiker.webp", width: 900, height: 618 },
  tent: { src: "/images/bears/bear-tent.webp", width: 900, height: 576 },
  // standing and beer share the same crop, so they can be crossfaded in place
  standing: { src: "/images/bears/bear-standing.webp", width: 550, height: 690 },
  beer: { src: "/images/bears/bear-beer.webp", width: 550, height: 690 },
  // travel story bears (Sellaronda), all 560px tall so they show at the same size; throw1 and throw2 share one canvas, so they can be crossfaded in place
  pretzel: { src: "/images/bears/bear-pretzel.webp", width: 676, height: 560 },
  ski: { src: "/images/bears/bear-ski.webp", width: 463, height: 560 },
  // the snowplough skier hit by the snowball, drawn on the same baseline as ski but on a wider canvas
  skiHit: { src: "/images/bears/bear-ski-hit.webp", width: 681, height: 467 },
  snowboard: { src: "/images/bears/bear-snowboard.webp", width: 581, height: 560 },
  throw1: { src: "/images/bears/bear-throw-1.webp", width: 606, height: 560 },
  throw2: { src: "/images/bears/bear-throw-2.webp", width: 606, height: 560 },
  // travel story bears (Cammino dei Borghi Silenti), also 560px tall
  walker: { src: "/images/bears/bear-walker.webp", width: 549, height: 560 },
  hush: { src: "/images/bears/bear-hush.webp", width: 573, height: 560 },
  map: { src: "/images/bears/bear-map.webp", width: 700, height: 560 },
  bench: { src: "/images/bears/bear-bench.webp", width: 596, height: 560 },
  sleeping: { src: "/images/bears/bear-sleeping.webp", width: 707, height: 560 },
} as const;

export type BearName = keyof typeof BEARS;
