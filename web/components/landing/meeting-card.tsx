"use client";

import * as React from "react";
import Image from "next/image";
import { Play } from "@phosphor-icons/react/dist/ssr";
import { useInView, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { Chip, Quote, Unfold } from "./citation";
import { EYEBROW } from "./tokens";

const HOLD = 5200;
const HOLD_AFTER_CLICK = 7000;

const VIEWS = [
  {
    id: "notes",
    label: "Notes",
    title: "Click a note, hear who said it.",
    body: "Every note carries a name and a time, and clicking one plays that part of the recording right there, so you never have to take a summary on faith.",
  },
  {
    id: "followups",
    label: "Follow-ups",
    title: "A list of who promised what.",
    body: "Every commitment gets an owner, a date and the second it was made. Yours sit at the top of Home until you tick them off.",
  },
  {
    id: "actions",
    label: "Actions",
    title: "It writes the Linear issue. You hit approve.",
    body: "When a meeting produces work, Raven drafts it as the thing it will become, a Linear issue or a Slack message, with the part of the recording that caused it attached. Nothing leaves without a tap.",
  },
] as const;

const STEPS: Record<number, number[]> = { 0: [900, 1500], 2: [1400, 1600, 2800] };

type Cursor = { view: number; step: number; hold: number; run: number };

export function MeetingCard({ plate }: { plate: string }) {
  const track = React.useRef<HTMLElement>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const band = React.useRef(0);
  const inView = useInView(stage, { amount: 0.5 });
  const reduced = useReducedMotion();
  const { scrollY } = useScroll();
  const [cur, setCur] = React.useState<Cursor>({ view: 0, step: 0, hold: HOLD, run: 0 });
  const [stageHeight, setStageHeight] = React.useState(0);

  React.useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setStageHeight(entry.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useMotionValueEvent(scrollY, "change", () => {
    const wrap = track.current;
    const pinned = stage.current;
    if (!wrap || !pinned) return;
    const range = wrap.offsetHeight - pinned.offsetHeight;
    if (range <= 0) return;
    const travelled = pinned.getBoundingClientRect().top - wrap.getBoundingClientRect().top;
    const progress = Math.min(1, Math.max(0, travelled / range));
    const next = Math.min(VIEWS.length - 1, Math.floor(progress * VIEWS.length));
    if (next === band.current) return;
    band.current = next;
    setCur((c) => ({ view: next, step: 0, hold: HOLD, run: c.run + 1 }));
  });

  React.useEffect(() => {
    if (!inView || reduced) return;
    const t = window.setTimeout(
      () => setCur((c) => ({ view: (c.view + 1) % VIEWS.length, step: 0, hold: HOLD, run: c.run + 1 })),
      cur.hold,
    );
    return () => clearTimeout(t);
  }, [inView, reduced, cur.hold, cur.run]);

  React.useEffect(() => {
    if (!inView) return;
    const view = cur.view;
    const run = cur.run;
    const timers = (STEPS[view] ?? []).map((ms, k) =>
      window.setTimeout(() => setCur((c) => (c.run === run ? { ...c, step: k + 1 } : c)), ms),
    );
    return () => timers.forEach(clearTimeout);
  }, [inView, cur.view, cur.run]);

  React.useEffect(() => {
    const jumpToActions = () => {
      if (window.location.hash !== "#actions") return;
      const wrap = track.current;
      const pinned = stage.current;
      if (!wrap || !pinned) return;
      const range = wrap.offsetHeight - pinned.offsetHeight;
      const top = wrap.getBoundingClientRect().top + window.scrollY;
      const stickTop = parseFloat(getComputedStyle(pinned).top) || 0;
      const into = (range * (VIEWS.length - 1)) / VIEWS.length + 24;
      window.scrollTo({ top: top + into - stickTop, behavior: "instant" });
    };
    jumpToActions();
    window.addEventListener("hashchange", jumpToActions);
    return () => window.removeEventListener("hashchange", jumpToActions);
  }, []);

  const select = (view: number) => setCur((c) => ({ view, step: 0, hold: HOLD_AFTER_CLICK, run: c.run + 1 }));
  const step = cur.step;

  return (
    <section
      id="actions"
      ref={track}
      style={{ "--stage-h": `${stageHeight}px` } as React.CSSProperties}
      className="relative z-[1] -mt-[140px] mb-20 scroll-mt-20 lg:-mt-[150px] lg:mb-32"
    >
      <div
        ref={stage}
        className="sticky top-[max(72px,calc(50dvh_-_var(--stage-h)_/_2))] mx-auto grid max-w-[1280px] gap-6 px-5 sm:px-10 lg:grid-cols-[180px_1fr_300px] lg:items-end lg:gap-9"
      >
        <ol className="flex flex-wrap gap-2 lg:block lg:pb-14">
          {VIEWS.map((v, i) => {
            const on = i === cur.view;
            return (
              <li key={v.id}>
                <button
                  type="button"
                  onClick={() => select(i)}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "block cursor-pointer font-serif text-[16px] transition-colors duration-300 lg:w-full lg:text-left lg:text-[19px]",
                    "h-9 rounded-[999px] px-4 shadow-e1 lg:h-auto lg:rounded-none lg:border-l-2 lg:px-0 lg:py-2 lg:pl-[18px] lg:shadow-none",
                    on
                      ? "bg-accent text-accent-ink lg:border-accent lg:bg-transparent lg:text-ink-1"
                      : "bg-paper text-ink-2 lg:border-rule lg:bg-transparent lg:text-ink-3 lg:hover:text-ink-1",
                  )}
                >
                  {v.label}
                </button>
              </li>
            );
          })}
        </ol>

        <div
          className={cn(
            "relative aspect-[4/5] w-full max-w-[680px] justify-self-center overflow-hidden rounded-[26px] bg-[#3a3b2e] sm:aspect-[16/11]",
            "shadow-[0_40px_80px_-30px_rgb(35_33_29/0.55),0_2px_10px_rgb(35_33_29/0.14)]",
          )}
        >
          <div aria-hidden className="absolute -inset-[6%]">
            <Image
              src={plate}
              alt=""
              fill
              quality={92}
              sizes="(min-width: 1024px) 680px, 100vw"
              className="object-cover object-[78%_68%]"
            />
          </div>
          <span className="absolute top-4 left-[18px] inline-flex h-[30px] items-center gap-2 rounded-[8px] bg-[rgb(35_33_29/0.5)] px-3 text-[13px] text-accent-ink/95 backdrop-blur-[6px]">
            <i aria-hidden className="size-[7px] rounded-full bg-[#e0463a] animate-[blink_1.6s_ease-in-out_infinite]" />
            Raven
            <span className="font-mono text-[12px] opacity-80">Recording · 47:12</span>
          </span>

          <Overlay on={cur.view === 0} label="What happened">
            <p className="m-0 font-serif text-[18.5px] leading-[1.45] font-light tracking-[-0.008em]">
              The room agreed to move the pilot to the 14th so Platform can rate-limit the ingest endpoint first.
              <Chip who="Priya" at="22:07" open={step >= 1} className="ml-1 align-[2px]" />
            </p>
            <Unfold open={step >= 1} openClassName="mt-3">
              <Quote
                size={16}
                text="If we don’t cap ingest before they’re on it, one bad import takes everyone down. I’d rather slip a week."
              >
                <span className="inline-flex items-center gap-[7px] text-[12.5px] text-ink-3">
                  <Play size={10} weight="fill" />
                  Play 0:14
                </span>
                <span className="mt-2 block h-[3px] w-[180px] overflow-hidden rounded-full bg-sunk">
                  <i
                    className="block h-full bg-accent"
                    style={{
                      width: step >= 2 ? "100%" : "0%",
                      transition: step >= 2 ? "width 3s linear" : "none",
                    }}
                  />
                </span>
              </Quote>
            </Unfold>
          </Overlay>

          <Overlay on={cur.view === 1} label="Someone needs to">
            <div className="flex items-start gap-3.5">
              <span aria-hidden className="mt-[3px] size-[18px] shrink-0 rounded-[5px] border border-field bg-paper" />
              <span>
                <span className="block text-[17px] leading-[1.45]">Rate-limit the ingest endpoint before pilot traffic</span>
                <span className="mt-[3px] block text-[12.5px] text-ink-3">
                  <b className="font-medium text-ink-2">Dev</b> · Thursday · <span className="font-mono text-accent">22:41</span>
                </span>
              </span>
            </div>
          </Overlay>

          <Overlay on={cur.view === 2} label="Raven would like to">
            <Proposal step={cur.view === 2 ? step : 0} />
          </Overlay>
        </div>

        <div className="grid lg:pb-14">
          {VIEWS.map((v, i) => {
            const on = i === cur.view;
            return (
              <div
                key={v.id}
                aria-hidden={!on}
                className={cn(
                  "[grid-area:1/1] transition-[opacity,transform] duration-[360ms] ease-out",
                  on ? "opacity-100" : "translate-y-[10px] opacity-0",
                )}
              >
                <h3 className="m-0 font-serif text-[26px] leading-[1.1] font-normal tracking-[-0.022em] text-balance lg:text-[32px]">
                  {v.title}
                </h3>
                <p className="mt-3.5 text-[15.5px] leading-[1.6] text-ink-2">{v.body}</p>
              </div>
            );
          })}
        </div>
      </div>
      <div aria-hidden className="h-[90dvh] lg:h-[120dvh]" />
    </section>
  );
}

function Overlay({ on, label, children }: { on: boolean; label: string; children: React.ReactNode }) {
  return (
    <div
      inert={!on}
      className={cn(
        "absolute inset-x-3.5 bottom-3.5 rounded-[16px] bg-paper p-4 shadow-e3 sm:inset-x-7 sm:bottom-7 sm:px-[22px] sm:py-5",
        "transition-[opacity,transform] duration-[400ms] ease-out",
        on ? "opacity-100" : "translate-y-[14px] opacity-0",
      )}
    >
      <p className={cn(EYEBROW, "mb-2")}>{label}</p>
      {children}
    </div>
  );
}

function Proposal({ step }: { step: number }) {
  const filed = step >= 3;
  return (
    <div>
      <p className="mb-2 flex items-center justify-between text-[13px] text-ink-2">
        Linear issue · Platform
        {filed && (
          <span className="pill-in inline-flex h-6 items-center rounded-[999px] bg-good-tint px-2.5 text-[13px] leading-none font-medium text-good">
            PLT-214
          </span>
        )}
      </p>
      <p
        className={cn(
          "mb-2 font-serif text-[20px] leading-[1.25] tracking-[-0.012em] text-balance transition-colors duration-200",
          filed && "text-ink-3",
        )}
      >
        Rate-limit the ingest endpoint before pilot traffic
      </p>
      <p className={cn("text-[13px] transition-colors duration-200", filed ? "text-ink-3" : "text-ink-2")}>
        {filed ? (
          "Filed for Dev, due Thursday"
        ) : (
          <>
            Dev took it for Thursday, because of what Priya said at <span className="font-mono text-accent">22:07</span>
          </>
        )}
      </p>
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity,margin-top] duration-300 ease-out",
          filed ? "mt-0 grid-rows-[0fr] opacity-0" : "mt-3.5 grid-rows-[1fr]",
        )}
      >
        <div className="flex min-h-0 flex-wrap items-center gap-2 overflow-hidden">
          <Button
            variant="primary"
            tabIndex={-1}
            className={cn("transition-transform duration-150", step === 1 && "scale-[0.96]")}
          >
            {step === 2 ? "Filing it" : "Approve"}
          </Button>
          <Button variant="secondary" tabIndex={-1}>
            Play the moment
          </Button>
          <Button variant="quiet" tabIndex={-1} className="ml-auto px-2">
            Dismiss
          </Button>
        </div>
      </div>
    </div>
  );
}
