/** The approved pace: durations are written at normal speed and played one and a half times faster. */
const SPEED = 1.5;
/** A slow frame, or a tab left in the background, does not skip part of the drawing. */
const LONGEST_FRAME_MS = 100;

export const mix = (from: number, to: number, u: number) => from + (to - from) * u;
export const smooth = (u: number) => u * u * (3 - 2 * u);
export const easeOut = (u: number) => 1 - (1 - u) ** 3;
/** Goes a little past the end and comes back */
export const overshoot = (u: number) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
/** Same number for the same input: the drawing is identical every time */
export function noise(n: number) {
  const value = Math.sin(n * 127.1) * 43758.5;
  return value - Math.floor(value);
}

export interface Clock {
  /** Calls onFrame with the progress (0 to 1) and the time since the last frame. Rejects when the splash is stopped. */
  run: (duration: number, onFrame: (progress: number, elapsed: number) => void) => Promise<void>;
  wait: (duration: number) => Promise<void>;
}

export function createClock(signal: AbortSignal): Clock {
  const run: Clock["run"] = (duration, onFrame) =>
    new Promise((resolve, reject) => {
      let played = 0;
      let previous = performance.now();
      const frame = (now: number) => {
        if (signal.aborted) return reject(signal.reason);
        const elapsed = Math.min(LONGEST_FRAME_MS, Math.max(0, now - previous)) * SPEED;
        previous = now;
        played += elapsed;
        try {
          onFrame(Math.min(1, played / duration), elapsed);
        } catch (error) {
          return reject(error);
        }
        if (played < duration) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  return { run, wait: (duration) => (duration > 0 ? run(duration, () => {}) : Promise.resolve()) };
}
