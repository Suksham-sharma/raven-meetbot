"use client";

import * as React from "react";
import { useInView, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { Chip, Quote, Unfold } from "./citation";

const ANSWER =
  "It moved to the 14th. Anya proposed the 7th at the kickoff, but Priya wanted the ingest rate limit in first and the room agreed to slip a week. Dev confirmed Thursday for the rate-limit work at the following standup, and nothing since has reopened the date.";

const WORDS = ANSWER.split(" ");

export function AskCard() {
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const reduced = useReducedMotion();
  const [step, setStep] = React.useState(0);

  React.useEffect(() => {
    if (!inView) return;
    const [streamAt, citeAt] = reduced ? [0, 0] : [500, 3600];
    const timers = [window.setTimeout(() => setStep(1), streamAt), window.setTimeout(() => setStep(2), citeAt)];
    return () => timers.forEach(clearTimeout);
  }, [inView, reduced]);

  return (
    <div
      ref={ref}
      className="relative mx-auto mt-14 w-full max-w-[760px] rounded-[24px] bg-white p-5 text-left shadow-e3 sm:px-9 sm:py-8"
    >
      <p className="m-0 border-b border-rule-lo pb-4 font-serif text-[22px] leading-[1.3] font-light tracking-[-0.014em] sm:text-[26px]">
        What did we decide about the pilot start date?
      </p>
      <p className="mt-3 mb-3.5 font-mono text-[12px] text-ink-3">Searched 34 meetings · Jan 3 to Sep 2</p>
      <p className={cn("stream mb-3.5 font-serif text-[17.5px] leading-[1.6] font-light", step >= 1 && "on")}>
        {WORDS.map((w, i) => (
          <span key={i} className="w" style={{ "--i": i } as React.CSSProperties}>
            {w}{" "}
          </span>
        ))}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <Chip who="Anya" at="12:04" />
        <Chip who="Priya" at="22:07" />
        <Chip who="Dev" at="4:18" open={step >= 2} />
      </div>
      <Unfold open={step >= 2} openClassName="mt-3.5">
        <Quote text="Thursday. I’ll have the limiter behind a flag by then, and we can turn it on before they start." />
      </Unfold>
    </div>
  );
}
