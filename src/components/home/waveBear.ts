const RAISE_MS = 380;
const WAVE_MS = 1500;
const WAVES = 3.5;
/** Degrees of the arm when it hangs along the body; raised, as in the drawing, is 0 */
const ARM_DOWN = { arm: -74, forearm: -62 };

/** The jointed pieces of a WavingBear */
function piecesOf(bear: HTMLElement) {
  const piece = (name: string) => bear.querySelector<HTMLElement>(`[data-piece="${name}"]`)!;
  return { trunk: piece("trunk"), arm: piece("arm"), forearm: piece("forearm") };
}

const turn = (degrees: number) => `rotate(${degrees}deg)`;

export function lowerArm(bear: HTMLElement) {
  const { arm, forearm } = piecesOf(bear);
  arm.style.transform = turn(ARM_DOWN.arm);
  forearm.style.transform = turn(ARM_DOWN.forearm);
}

export function restArm(bear: HTMLElement) {
  const { arm, forearm } = piecesOf(bear);
  arm.style.transform = forearm.style.transform = "";
}

/** Waves once: mostly the forearm, with the shoulder and the body going along. A lowered arm is raised first. */
export function waveBear(bear: HTMLElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { trunk, arm, forearm } = piecesOf(bear);
  if (forearm.getAnimations().length > 0) return;

  const raise = arm.style.transform ? RAISE_MS : 0;
  const duration = raise + WAVE_MS;
  const steps = Math.round(duration / 25);
  const frames = Array.from({ length: steps + 1 }, (_, step) => {
    const time = (step / steps) * duration;
    const raised = raise ? Math.min(1, time / raise) : 1;
    // the arm goes a little past its place and comes back
    const down = 1 - (1 + 2.4 * (raised - 1) ** 3 + 1.4 * (raised - 1) ** 2);
    const u = Math.max(0, (time - raise) / WAVE_MS);
    const strength = Math.sin((Math.min(1, u * 5) * Math.PI) / 2) * Math.min(1, (1 - u) * 4);
    const swing = Math.sin(u * 2 * Math.PI * WAVES) * strength;
    return {
      arm: turn(ARM_DOWN.arm * down + swing * 3.5),
      forearm: turn(ARM_DOWN.forearm * down - swing * 21 - strength * 3),
      trunk: `rotate(${swing * 1.3}deg) translateY(${-Math.abs(swing) * 0.5}%)`,
    };
  });
  restArm(bear);
  for (const [name, element] of Object.entries({ trunk, arm, forearm })) {
    element.animate(frames.map((frame) => ({ transform: frame[name as keyof typeof frame] })), duration);
  }
}
