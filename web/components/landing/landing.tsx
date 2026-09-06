import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Wordmark } from "@/components/brand/wordmark";
import { GoogleMark } from "@/components/brand/google-mark";
import { cn } from "@/lib/cn";
import { AskCard } from "./ask-card";
import { ClosingRibbon } from "./closing-ribbon";
import { Hero } from "./hero";
import { MeetingCard } from "./meeting-card";
import { Nav } from "./nav";
import { Reveal } from "./reveal";
import { CONTAINER, PRIMARY } from "./tokens";

const HERO_PLATE = "/landing/hero-plate.jpg";
const CLOSING_PLATE = "/landing/closing-plate.jpg";

const CURVE =
  "M -160 820 C 160 860, 300 520, 560 470 C 820 420, 1000 440, 1160 560 C 1290 660, 1260 800, 1120 790 C 980 780, 1000 600, 1180 500 C 1380 390, 1560 420, 1720 520";

const RULES = [
  "Everyone in the call can see it.",
  "It reads your calendar. It never writes to it.",
  "Nothing is sent without your tap.",
  "Your recordings are yours.",
];

export function Landing() {
  return (
    <div className="relative overflow-x-clip">
      <noscript>
        <style>{".reveal{opacity:1;transform:none}"}</style>
      </noscript>
      <Nav />
      <Hero />
      <div className="relative z-[4]">
        <Opener />
        <MeetingCard plate={HERO_PLATE} />
        <Ask />
        <Trust />
        <Closing />
        <Footer />
      </div>
    </div>
  );
}

const KICKER = "block text-[12px] font-semibold uppercase tracking-[0.14em]";
const TITLE =
  "mx-auto max-w-[900px] font-serif text-[40px] leading-[0.98] font-normal tracking-[-0.034em] text-balance sm:text-[56px] lg:text-[72px]";
const SENTENCE = "mx-auto mt-6 max-w-[620px] text-[17px] leading-[1.6] sm:text-[18px]";

function Opener() {
  return (
    <section
      id="join"
      className={cn(
        "relative -mt-10 scroll-mt-16 rounded-t-[36px] px-6 pt-[72px] pb-[180px] text-center text-accent-ink sm:px-10 lg:pt-[120px] lg:pb-[260px]",
        "bg-[radial-gradient(120%_90%_at_30%_0%,#3b5c28_0%,#2f4a21_50%,#253c1a_100%)]",
      )}
    >
      <span className={cn(KICKER, "mb-[22px] text-accent-ink/60")}>In the call</span>
      <h2 className={TITLE}>
        Add it to the call. <em className="font-light italic">That&rsquo;s it.</em>
      </h2>
      <p className={cn(SENTENCE, "text-accent-ink/72")}>
        Connect Google Calendar and Raven shows up to every meeting with a Meet link, a minute early. It sits in the
        call as a participant with its own tile, leaves when everyone does, and has the notes ready before
        you&rsquo;re back at your desk.
      </p>
    </section>
  );
}

function Ask() {
  return (
    <Reveal as="section" className="relative scroll-mt-16 overflow-hidden px-5 pt-20 pb-24 text-center sm:px-10 lg:pt-24 lg:pb-[140px]">
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="ask-curve-shade" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#3d6029" />
            <stop offset="0.5" stopColor="#2f4a21" />
            <stop offset="1" stopColor="#243a19" />
          </linearGradient>
        </defs>
        <path
          d={CURVE}
          fill="none"
          stroke="url(#ask-curve-shade)"
          strokeWidth="92"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div id="memory" className="relative scroll-mt-16">
        <span className={cn(KICKER, "mb-[22px] text-ink-3")}>Any meeting</span>
        <h2 className={TITLE}>
          Ask what happened <em className="font-light italic">in any meeting.</em>
        </h2>
        <p className={cn(SENTENCE, "text-ink-2")}>
          Raven remembers every call, not just the last one. Ask what was decided, who took what, or how a plan
          changed, and the answer names the person and the time.
        </p>
        <AskCard />
      </div>
    </Reveal>
  );
}

function Trust() {
  return (
    <Reveal
      as="section"
      className="relative mx-5 grid scroll-mt-20 gap-10 rounded-[28px] bg-card px-6 py-12 sm:mx-6 sm:px-10 lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-16 lg:px-16 lg:py-[72px]"
    >
      <div id="trust" className="scroll-mt-24">
        <h2 className="m-0 font-serif text-[36px] leading-[1.02] font-normal tracking-[-0.028em] text-balance sm:text-[46px]">
          A participant, <em className="font-light italic">not a wiretap.</em>
        </h2>
        <p className="mt-[18px] max-w-[440px] text-[16px] leading-[1.6] text-ink-2">
          The category has spent two years apologising for meeting bots. Raven is one, on purpose, and the rules it
          follows are the ones you&rsquo;d want a person in the room to follow.
        </p>
        <Link
          href="/privacy"
          className="group mt-[18px] inline-flex items-center gap-1.5 text-[15px] font-medium text-ink-2 transition-colors duration-150 hover:text-accent"
        >
          Read the privacy page
          <ArrowRight size={14} className="transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
        </Link>
      </div>
      <ul className="m-0 list-none border-t border-rule p-0">
        {RULES.map((rule) => (
          <li
            key={rule}
            className="border-b border-rule py-4 font-serif text-[20px] leading-[1.2] font-normal tracking-[-0.014em] sm:py-[18px] sm:text-[24px]"
          >
            {rule}
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

function Closing() {
  return (
    <Reveal
      as="section"
      className="relative mx-5 mt-6 mb-6 flex flex-col overflow-hidden rounded-[32px] bg-paper sm:mx-6 lg:mt-8 lg:grid lg:min-h-[720px] lg:items-center"
    >
      <div aria-hidden className="relative order-2 h-[340px] lg:absolute lg:inset-0 lg:h-auto">
        <Image src={CLOSING_PLATE} alt="" fill quality={92} sizes="100vw" className="object-cover object-[100%_60%]" />
        <div className="absolute inset-x-0 top-0 h-[45%] bg-gradient-to-b from-paper to-transparent lg:hidden" />
        <div className="absolute inset-0 hidden bg-[linear-gradient(to_right,var(--color-paper)_0%,rgb(248_246_241/0.92)_30%,rgb(248_246_241/0.5)_48%,transparent_64%)] lg:block" />
        <div className="absolute inset-x-0 bottom-0 h-[150px] lg:h-[220px]">
          <ClosingRibbon />
        </div>
      </div>
      <div className="relative max-w-[640px] px-6 pt-14 pb-10 sm:px-10 lg:px-10 lg:pt-[120px] lg:pb-[220px] lg:pl-24">
        <h2 className="m-0 font-serif text-[40px] leading-[0.98] font-normal tracking-[-0.034em] text-balance sm:text-[52px] lg:text-[64px]">
          Try it on <em className="font-light italic">your next call.</em>
        </h2>
        <p className="mt-6 max-w-[620px] text-[17px] leading-[1.6] text-ink-2 sm:text-[18px]">
          The first two meetings are free. Sign in with Google, connect your calendar, and Raven will be in the next
          one that has a Meet link.
        </p>
        <div className="mt-8">
          <a href="/api/v1/auth/google" className={PRIMARY}>
            <GoogleMark />
            Continue with Google
          </a>
        </div>
        <p className="mt-3.5 text-[13px] text-ink-3">Raven is visible in every call.</p>
      </div>
    </Reveal>
  );
}

function Footer() {
  return (
    <footer className="mt-2">
      <div className={cn(CONTAINER, "flex flex-col gap-4 py-8 text-[13px] text-ink-3 sm:flex-row sm:items-center sm:justify-between")}>
        <Wordmark className="text-[18px] text-ink-1" />
        <p>Works with Google Meet today. Zoom and Teams are next.</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/privacy" className="transition-colors hover:text-ink-1">
            Privacy
          </Link>
          <Link href="/terms" className="transition-colors hover:text-ink-1">
            Terms
          </Link>
          <Link href="/login" className="transition-colors hover:text-ink-1">
            Sign in
          </Link>
          <Link href="/register" className="transition-colors hover:text-ink-1">
            Make an account
          </Link>
        </div>
      </div>
    </footer>
  );
}
