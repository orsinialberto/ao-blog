/**
 * The bear with cap and backpack: it walks into the splash, stamps and then stays on the homepage and waves.
 * Every drawing has the same canvas, so they can be swapped in place; arms are separate pieces that turn on their
 * joints, like a paper puppet. Joints are measured on the pixels of the canvas.
 */
const FOLDER = "/images/bears/traveller";

export const TRAVELLER_SIZE = { width: 480, height: 592 };

export const TRAVELLER = {
  /** Order of a step: the legs apart, one foot passing, the other foot passing */
  walk: [`${FOLDER}/walk-1.webp`, `${FOLDER}/walk-2.webp`, `${FOLDER}/walk-3.webp`],
  /** `arm` holds the small stamp, `paw` is the same arm without it */
  stamp: { body: `${FOLDER}/stamp-body.webp`, arm: `${FOLDER}/stamp-arm.webp`, paw: `${FOLDER}/stamp-paw.webp` },
  wave: { body: `${FOLDER}/wave-body.webp`, arm: `${FOLDER}/wave-arm.webp`, forearm: `${FOLDER}/wave-forearm.webp` },
};

export const TRAVELLER_JOINTS = {
  stampShoulder: { x: 292, y: 218 },
  waveShoulder: { x: 150, y: 224 },
  waveElbow: { x: 104, y: 213 },
};

/** Where a piece turns, as a CSS transform-origin */
export const jointOrigin = ({ x, y }: { x: number; y: number }) =>
  `${(x / TRAVELLER_SIZE.width) * 100}% ${(y / TRAVELLER_SIZE.height) * 100}%`;
