"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { TRAVELLER, TRAVELLER_JOINTS, TRAVELLER_SIZE, jointOrigin } from "@/config/travellerBear";
import { withBasePath } from "@/lib/paths";
import { isSplashOn } from "./splash/splashState";
import { waveBear } from "./waveBear";

/** BearReveal has slid the bear in by then */
const FIRST_WAVE_MS = 1500;

function Piece({ name, src, origin, children }: { name: string; src: string; origin: string; children?: ReactNode }) {
  return (
    <div data-piece={name} className="absolute inset-0" style={{ transformOrigin: origin }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- pieces of one drawing, stacked at the size of the slot */}
      <img src={withBasePath(src)} alt="" {...TRAVELLER_SIZE} className="absolute inset-0 h-full w-full" />
      {children}
    </div>
  );
}

/** The bear of the home hero: waves when it arrives and whenever the mouse, or a finger, touches it. */
export function WavingBear() {
  const bearRef = useRef<HTMLDivElement>(null);

  const wave = () => {
    if (bearRef.current) waveBear(bearRef.current);
  };

  useEffect(() => {
    // in the splash the bear waves at the end of its walk
    if (isSplashOn()) return;
    const timer = setTimeout(wave, FIRST_WAVE_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      ref={bearRef}
      data-waving-bear
      onPointerEnter={wave}
      onPointerDown={wave}
      className="pointer-events-auto relative aspect-[480/592] w-full origin-bottom"
    >
      <Piece name="trunk" src={TRAVELLER.wave.body} origin="50% 100%">
        <Piece name="arm" src={TRAVELLER.wave.arm} origin={jointOrigin(TRAVELLER_JOINTS.waveShoulder)}>
          <Piece name="forearm" src={TRAVELLER.wave.forearm} origin={jointOrigin(TRAVELLER_JOINTS.waveElbow)} />
        </Piece>
      </Piece>
    </div>
  );
}
