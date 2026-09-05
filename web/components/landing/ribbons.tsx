"use client";

import * as React from "react";
import { useReducedMotion, useScroll, useVelocity } from "motion/react";

const FRONT = [
  ["Priya", "If we don’t cap ingest before they’re on it, one bad import takes everyone down. ", "I’d rather slip a week."],
  ["Dev", "Thursday. I’ll have the limiter behind a flag by then."],
  ["Anya", "Then the pilot starts on the fourteenth. I’ll update the timeline doc."],
] as const;

const BACK = [
  ["Maya", "The vendor still hasn’t sent the signed DPA, I’ll chase them tomorrow."],
  ["Anya", "Let’s book the retro for the twenty-first while everyone’s here."],
  ["Priya", "And someone should tell design the timeline moved."],
] as const;

const GAP = "   ";

function Lines({ lines }: { lines: ReadonlyArray<ReadonlyArray<string>> }) {
  return (
    <>
      {[0, 1].map((pass) =>
        lines.map(([who, said, hit], i) => (
          <React.Fragment key={`${pass}-${i}`}>
            <tspan className="who">{who}</tspan>
            {"  "}
            {said}
            {hit && <tspan className="hit">{hit}</tspan>}
            {GAP}
          </React.Fragment>
        )),
      )}
    </>
  );
}

const FRONT_PATH = "M -200 110 C 250 200, 550 60, 850 170 S 1350 290, 1800 170";
const BACK_PATH = "M -200 250 C 300 170, 600 300, 900 200 S 1400 90, 1800 150";

export function Ribbons() {
  const front = React.useRef<SVGTextPathElement>(null);
  const back = React.useRef<SVGTextPathElement>(null);
  const reduced = useReducedMotion();
  const { scrollY } = useScroll();
  const velocity = useVelocity(scrollY);

  React.useEffect(() => {
    if (reduced) return;
    const tracks = [
      { el: front.current, speed: -0.058, off: 0, half: 0 },
      { el: back.current, speed: -0.032, off: 0, half: 0 },
    ];
    const measure = () => {
      for (const t of tracks) {
        const text = t.el?.parentElement as SVGTextElement | null;
        t.half = text ? text.getComputedTextLength() / 2 : 0;
      }
    };
    measure();
    window.addEventListener("resize", measure);
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(now - last, 64);
      last = now;
      const push = Math.max(-0.07, Math.min(0.07, velocity.get() / 18000));
      for (const t of tracks) {
        if (!t.el || !t.half) continue;
        t.off += dt * (t.speed - push);
        if (t.off < -t.half) t.off += t.half;
        if (t.off > 0) t.off -= t.half;
        t.el.setAttribute("startOffset", String(t.off));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, [reduced, velocity]);

  return (
    <div className="ribbons" aria-hidden>
      <svg className="ribbon-back" viewBox="0 0 1600 340">
        <defs>
          <path id="ribbon-back-path" d={BACK_PATH} />
        </defs>
        <use href="#ribbon-back-path" className="band" />
        <use href="#ribbon-back-path" className="edge" />
        <text dy="11">
          <textPath ref={back} href="#ribbon-back-path" startOffset="0">
            <Lines lines={BACK} />
          </textPath>
        </text>
      </svg>
      <svg className="ribbon-front" viewBox="0 0 1600 340">
        <defs>
          <path id="ribbon-front-path" d={FRONT_PATH} />
          <linearGradient id="ribbon-shade" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#3d6029" />
            <stop offset="0.28" stopColor="#2f4a21" />
            <stop offset="0.5" stopColor="#243a19" />
            <stop offset="0.72" stopColor="#2f4a21" />
            <stop offset="1" stopColor="#3d6029" />
          </linearGradient>
          <filter id="ribbon-lift" x="-5%" y="-40%" width="110%" height="180%">
            <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#23211d" floodOpacity="0.28" />
          </filter>
        </defs>
        <use href="#ribbon-front-path" className="band" />
        <use href="#ribbon-front-path" className="edge" />
        <use href="#ribbon-front-path" className="edge-lo" />
        <text dy="14">
          <textPath ref={front} href="#ribbon-front-path" startOffset="0">
            <Lines lines={FRONT} />
          </textPath>
        </text>
      </svg>
    </div>
  );
}
