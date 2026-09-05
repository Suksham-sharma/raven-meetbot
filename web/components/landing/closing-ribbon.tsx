"use client";

import * as React from "react";
import { useReducedMotion, useScroll, useVelocity } from "motion/react";

const LINES = [
  ["Anya", "Then the pilot starts on the fourteenth. I’ll update the timeline doc."],
  ["Dev", "Thursday. I’ll have the limiter behind a flag by then."],
] as const;

const PATH = "M -200 150 C 300 90, 700 190, 1000 120 S 1500 60, 1800 110";
const SPEED = -0.05;

export function ClosingRibbon() {
  const track = React.useRef<SVGTextPathElement>(null);
  const reduced = useReducedMotion();
  const { scrollY } = useScroll();
  const velocity = useVelocity(scrollY);

  React.useEffect(() => {
    if (reduced) return;
    const el = track.current;
    if (!el) return;
    let half = 0;
    const measure = () => {
      const text = el.parentElement as SVGTextElement | null;
      half = text ? text.getComputedTextLength() / 2 : 0;
    };
    measure();
    window.addEventListener("resize", measure);
    let off = 0;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(now - last, 64);
      last = now;
      const push = Math.max(-0.07, Math.min(0.07, velocity.get() / 18000));
      if (half) {
        off += dt * (SPEED - push);
        if (off < -half) off += half;
        if (off > 0) off -= half;
        el.setAttribute("startOffset", String(off));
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
      <svg className="ribbon-end" viewBox="0 0 1600 220">
        <defs>
          <path id="ribbon-end-path" d={PATH} />
          <linearGradient id="ribbon-end-shade" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#3d6029" />
            <stop offset="0.5" stopColor="#243a19" />
            <stop offset="1" stopColor="#3d6029" />
          </linearGradient>
        </defs>
        <use href="#ribbon-end-path" className="band" />
        <text dy="10">
          <textPath ref={track} href="#ribbon-end-path" startOffset="0">
            {[0, 1].map((pass) =>
              LINES.map(([who, said]) => (
                <React.Fragment key={`${pass}-${who}`}>
                  <tspan className="who">{who}</tspan>
                  {"  "}
                  {said}
                  {"   "}
                </React.Fragment>
              )),
            )}
          </textPath>
        </text>
      </svg>
    </div>
  );
}
