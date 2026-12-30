import { TRAVELLER, TRAVELLER_JOINTS, TRAVELLER_SIZE, jointOrigin } from "@/config/travellerBear";
import { withBasePath } from "@/lib/paths";
import { lowerArm, waveBear } from "../waveBear";
import { easeOut, mix, noise, overshoot, smooth, type Clock } from "./clock";

/** One step: how long it takes and how far it goes, in heights of the bear */
const STEP_MS = 640;
const STEP_LENGTH = 0.38;

/** The paw from the shoulder, in the drawing with the arm forward */
const PAW = { x: 104, y: -62 };
/** The small stamp in that paw, also from the shoulder */
const HELD_STAMP = { x: 122, y: -6 };
/** The arm on the page: stretched and turned like this */
const PRESSED = { stretch: 1.32, degrees: -6 };

const INK = "#33261d";

/** The stamp seen from behind, as large as its print */
const STAMP_BACK = `<svg viewBox="-52 -52 104 104" style="width:100%;height:100%;overflow:visible"><circle r="49" fill="#c9cac4" stroke="#181818" stroke-width="6"/><g fill="none" stroke="#181818" stroke-linecap="round"><path stroke-width="2.4" d="M-34-20A40 40 0 0 1 8-39M39 8A40 40 0 0 1 12 38M-39 10A40 40 0 0 0-20 34"/><path stroke-width="1.8" d="M-24-14A28 28 0 0 1 10-26M27 6A28 28 0 0 1 4 28M-27 8A28 28 0 0 0-12 25"/></g><circle r="17" fill="#dfe0da" stroke="#181818" stroke-width="5"/><path d="M-8-5A9 9 0 0 1 2-9" fill="none" stroke="#181818" stroke-width="2.4" stroke-linecap="round"/></svg>`;

interface Stage {
  overlay: HTMLElement;
  clock: Clock;
  hero: HTMLElement;
  /** The link with the stamp */
  stamp: HTMLElement;
  /** Where the bear of the page stands, and that bear */
  slot: HTMLElement;
  greeter: HTMLElement;
  reveal: (element: HTMLElement) => void;
}

function createPuppet(overlay: HTMLElement) {
  const image = (src: string, origin = "") => {
    const element = new Image();
    element.src = withBasePath(src);
    element.style.transformOrigin = origin;
    return element;
  };
  const shoulder = jointOrigin(TRAVELLER_JOINTS.stampShoulder);
  const walk = TRAVELLER.walk.map((src) => image(src));
  const stamp = {
    body: image(TRAVELLER.stamp.body),
    arm: image(TRAVELLER.stamp.arm, shoulder),
    paw: image(TRAVELLER.stamp.paw, shoulder),
  };
  const images = [...walk, stamp.body, stamp.arm, stamp.paw];
  const element = document.createElement("div");
  element.className = "splash-puppet";
  element.append(...images);
  overlay.append(element);

  const show = (...visible: HTMLElement[]) =>
    images.forEach((each) => (each.style.visibility = visible.includes(each) ? "visible" : "hidden"));
  show();
  return {
    element,
    loaded: Promise.all(images.map((each) => each.decode())),
    showStep: (step: number) => show(walk[step]),
    /** With the small stamp in the paw, or with the paw alone */
    showStamping: (holding: boolean) => show(stamp.body, holding ? stamp.arm : stamp.paw),
    swingArm(degrees: number, stretch = 1) {
      stamp.arm.style.transform = stamp.paw.style.transform = `rotate(${degrees}deg) scale(${stretch})`;
    },
  };
}

/** Ink that splashes out around the stamp */
function splashInk(overlay: HTMLElement, x: number, y: number, radius: number) {
  const DROPS = 18;
  for (let i = 0; i < DROPS; i++) {
    const drop = document.createElement("i");
    const [width, height] = i % 3 ? [3 + (i % 3) * 2, 3 + (i % 3) * 2] : [radius * 0.2, 3];
    drop.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${width}px;height:${height}px;border-radius:9px;background:${INK}`;
    overlay.append(drop);
    const angle = (i / DROPS) * 360 + noise(i) * 12;
    const at = (distance: number) => `rotate(${angle}deg) translateX(${distance}px)`;
    drop
      .animate(
        [
          { transform: at(radius * 1.02), opacity: 0.9 },
          { transform: `${at(radius * (1.25 + noise(i + 40) * 0.35))} scale(0.4)`, opacity: 0 },
        ],
        { duration: 380 + noise(i) * 160, easing: "cubic-bezier(.23,1,.32,1)", fill: "both" },
      )
      .finished.then(() => drop.remove(), () => {});
  }
}

function rotate({ x, y }: typeof PAW, degrees: number) {
  const angle = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
}

/** The bear walks in, stamps the page, walks to its place and becomes the bear of the page, which waves. */
export function createBear({ overlay, clock, hero, stamp, slot, greeter, reveal }: Stage) {
  const puppet = createPuppet(overlay);
  const place = slot.getBoundingClientRect();
  const print = stamp.getBoundingClientRect();
  const { width, height } = place;
  const scale = height / TRAVELLER_SIZE.height;
  puppet.element.style.width = `${width}px`;
  puppet.element.style.height = `${height}px`;

  const centre = { x: print.left + print.width / 2, y: print.top + print.height / 2 };
  const radius = print.width / 2;
  /** Where a point of the arm is on the puppet when the arm is turned and stretched */
  const onArm = (point: typeof PAW, degrees: number, stretch: number) => {
    const { x, y } = rotate(point, degrees);
    const shoulder = TRAVELLER_JOINTS.stampShoulder;
    return { x: (shoulder.x + x * stretch) * scale, y: (shoulder.y + y * stretch) * scale };
  };
  const paw = onArm(PAW, PRESSED.degrees, PRESSED.stretch);
  /** Where it stops to stamp, and how high it has to jump for its paw to reach the middle of the stamp */
  const stampX = centre.x - paw.x;
  const leap = Math.max(0, place.top + paw.y - centre.y);
  const stepsBetween = (from: number, to: number) => Math.max(1, Math.round((to - from) / (height * STEP_LENGTH)));

  const walk = (from: number, to: number) => {
    const steps = stepsBetween(from, to);
    return clock.run(steps * STEP_MS, (u) => {
      const phase = (u * steps) % 1;
      puppet.showStep(phase < 0.27 || phase >= 0.82 ? 0 : phase < 0.56 ? 1 : 2);
      puppet.element.style.transform = `translate(${mix(from, to, u)}px, ${place.top - Math.sin(phase * Math.PI) * height * 0.018}px)`;
    });
  };

  const pose = (up: number, lean = 0, scaleX = 1, scaleY = 1, back = 0) => {
    puppet.element.style.transform = `translate(${stampX - back}px, ${place.top - up}px) rotate(${lean}deg) scale(${scaleX}, ${scaleY})`;
  };

  /** Where the small stamp is on the page: the bear leans around its feet */
  const heldStampAt = (up: number, lean: number, degrees: number, stretch: number) => {
    const held = onArm(HELD_STAMP, degrees, stretch);
    const fromFeet = rotate({ x: held.x - width / 2, y: held.y - height }, lean);
    return { x: stampX + width / 2 + fromFeet.x, y: place.top - up + height + fromFeet.y };
  };

  function createStampBack() {
    const element = document.createElement("div");
    element.innerHTML = STAMP_BACK;
    element.style.cssText = `position:absolute;left:${centre.x - radius}px;top:${centre.y - radius}px;width:${2 * radius}px;height:${2 * radius}px;opacity:0`;
    puppet.element.before(element);
    return {
      element,
      /** lift: 0 on the page, 1 in the paw */
      hold(size: number, lift: number, degrees = 0, shift = { x: 0, y: -lift * radius * 0.5 }) {
        element.style.opacity = "1";
        element.style.transform = `translate(${shift.x}px, ${shift.y}px) rotate(${degrees}deg) scale(${size})`;
        element.style.filter = `drop-shadow(${lift * 16}px ${3 + lift * 34}px ${2 + lift * 14}px rgba(0, 0, 0, ${0.4 - lift * 0.22}))`;
      },
    };
  }

  async function pressStamp() {
    const { swingArm, showStamping } = puppet;
    showStamping(true);
    swingArm(38);
    pose(0);
    // takes the stamp out and winds up
    await clock.run(420, (u) => {
      swingArm(mix(38, -6, overshoot(u)));
      pose(0, mix(0, -1.5, u));
    });
    await clock.wait(160);
    await clock.run(460, (u) => {
      const e = smooth(u);
      swingArm(mix(-6, -30, e));
      pose(0, mix(-1.5, -7, e), mix(1, 1.04, e), mix(1, 0.93, e), height * 0.03 * e);
    });
    await clock.wait(90);

    // up, and down on the page
    await clock.run(300, (u) => {
      const e = easeOut(u);
      pose(leap * 1.12 * e, mix(-7, -3, e), mix(1.04, 0.97, e), mix(0.93, 1.05, e), height * 0.03 * (1 - e));
    });
    const back = createStampBack();
    await clock.run(150, (u) => {
      const e = u * u;
      swingArm(mix(-30, PRESSED.degrees, e), mix(1, PRESSED.stretch, e));
      pose(mix(leap * 1.12, leap, e), mix(-3, 5, e));
      if (u <= 0.35) return;
      const landing = (u - 0.35) / 0.65;
      showStamping(false);
      back.hold(mix(0.35, 1.06, landing), 1 - landing);
    });
    hero.animate(
      ["none", "translate(3px, 6px)", "translate(-4px, -4px)", "translate(2px, 3px)", "translate(-1px, -1px)", "none"].map(
        (transform) => ({ transform }),
      ),
      300,
    );
    splashInk(overlay, centre.x, centre.y, radius);

    // leans on it, rocking it a little so that the ink takes
    await clock.run(560, (u) => {
      const rock = Math.sin(u * Math.PI * 3) * (1 - u * 0.4);
      const weight = Math.sin(u * Math.PI);
      back.hold(1.03 - weight * 0.03, 0, rock * 4);
      swingArm(PRESSED.degrees + rock * 1.6, PRESSED.stretch);
      pose(leap, 5 + rock * 1.2, 1 + weight * 0.02, 1 - weight * 0.03);
    });

    // off the page: the print is there, still wet
    reveal(stamp);
    stamp.animate(
      [
        { filter: `contrast(1.6) drop-shadow(0 0 1.5px ${INK})`, scale: "1.035" },
        { filter: `contrast(1) drop-shadow(0 0 0 ${INK}00)`, scale: "1" },
      ],
      { duration: 1100, easing: "cubic-bezier(.23,1,.32,1)" },
    );
    await clock.run(300, (u) => {
      const e = easeOut(u);
      const [up, lean] = [leap * (1 + 0.05 * Math.sin(u * 3)), mix(5, -5, e)];
      const [degrees, stretch] = [mix(PRESSED.degrees, -34, e), mix(PRESSED.stretch, 1, e)];
      const held = heldStampAt(up, lean, degrees, stretch);
      back.hold(mix(1.03, 0.3, e), e, 0, { x: (held.x - centre.x) * e, y: (held.y - centre.y) * e });
      swingArm(degrees, stretch);
      pose(up, lean);
    });
    back.element.remove();
    showStamping(true);

    await clock.run(180 + leap * 1.1, (u) => {
      pose(leap * (1 - u * u), mix(-5, 0, u));
      swingArm(mix(-34, -20, u));
    });
    // bends its knees as it lands
    await clock.run(360, (u) => {
      const bend = Math.sin(u * Math.PI * 2) * (1 - u);
      pose(0, 0, 1 + 0.05 * bend, 1 - 0.09 * bend);
    });

    // looks at it, pleased, and puts the stamp away
    await clock.run(520, (u) => pose(0, Math.sin(u * Math.PI * 2) * -2.5, 1, 1 + Math.sin(u * Math.PI * 4) * 0.012));
    await clock.run(300, (u) => swingArm(mix(-20, 42, smooth(u))));
  }

  /** Feet together, down, and a small hop in which the profile gives way to the front; it lands raising its arm. */
  async function turnAndWave() {
    const squash = (up: number, lean: number, scaleX: number, scaleY: number) =>
      `translateY(${-up}px) rotate(${lean}deg) scale(${scaleX}, ${scaleY})`;
    const profile = (transform: string) => {
      puppet.element.style.transform = `translate(${place.left}px, ${place.top}px) ${transform}`;
    };
    puppet.showStep(1);
    profile("");
    await clock.wait(130);
    await clock.run(230, (u) => {
      const e = smooth(u);
      profile(squash(0, -3 * e, 1 + 0.05 * e, 1 - 0.09 * e));
    });

    lowerArm(greeter);
    greeter.style.opacity = "0";
    reveal(slot);
    await clock.run(400, (u) => {
      const up = height * 0.085 * 4 * u * (1 - u);
      const turned = Math.max(0, (u - 0.36) / 0.64);
      profile(squash(up, mix(-3, 3, u), mix(1.05, 0.5, smooth(Math.min(1, u * 2))), mix(0.91, 1.04, Math.min(1, u * 3))));
      puppet.element.style.opacity = `${1 - Math.min(1, Math.max(0, (u - 0.44) / 0.08))}`;
      greeter.style.transform = squash(up, mix(4, 0, u), mix(0.52, 1, easeOut(turned)), 1.03);
      greeter.style.opacity = `${Math.min(1, Math.max(0, (u - 0.36) / 0.16))}`;
    });
    puppet.element.remove();

    waveBear(greeter);
    await clock.run(420, (u) => {
      const bounce = Math.exp(-u * 4.2) * Math.cos(u * 11);
      greeter.style.transform = squash(0, 0, 1 + 0.055 * bounce, 1 - 0.085 * bounce);
    });
    greeter.style.transform = "";
    await clock.wait(1900);
  }

  return {
    loaded: puppet.loaded,
    /** How long the walk to the stamp takes */
    entranceMs: stepsBetween(-width, stampX) * STEP_MS,
    enter: () => walk(-width, stampX),
    pressStamp,
    walkToPlace: () => walk(stampX, place.left),
    turnAndWave,
  };
}
