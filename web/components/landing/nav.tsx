"use client";

import * as React from "react";
import Link from "next/link";
import { useMotionValueEvent, useScroll } from "motion/react";
import { Wordmark } from "@/components/brand/wordmark";
import { cn } from "@/lib/cn";

const LINKS = [
  { id: "join", label: "How it works" },
  { id: "actions", label: "Actions" },
  { id: "memory", label: "Memory" },
  { id: "trust", label: "Trust" },
] as const;

const SHELL = "transition-[max-width,height,padding,border-radius,background-color,box-shadow,border-color] duration-300 ease-out";

const FLOATING = cn(
  "h-12 max-w-[calc(100%-24px)] rounded-[999px] pr-1.5 pl-4 sm:max-w-[720px] sm:pl-5",
  "border-rule/80 bg-paper/80 backdrop-blur-xl",
  "shadow-[inset_0_1px_0_rgb(255_255_255/0.7),0_1px_2px_rgb(35_33_29/0.05),0_14px_32px_-14px_rgb(35_33_29/0.22)]",
);

const FLUSH = "h-16 max-w-[1180px] rounded-none border-transparent bg-transparent px-6 sm:px-10";

function sectionAt(y: number) {
  const line = y + window.innerHeight * 0.4;
  let current: string | null = null;
  for (const { id } of LINKS) {
    const el = document.getElementById(id);
    if (el && el.getBoundingClientRect().top + y <= line) current = id;
  }
  return current;
}

export function Nav() {
  const [scrolled, setScrolled] = React.useState(false);
  const [active, setActive] = React.useState<string | null>(null);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (y) => {
    setScrolled(y > 40);
    setActive(sectionAt(y));
  });

  return (
    <header
      className={cn(
        "pointer-events-none sticky top-0 z-30 transition-[padding] duration-300 ease-out",
        scrolled ? "pt-3 sm:pt-4" : "pt-0",
      )}
    >
      <div
        className={cn(
          "pointer-events-auto mx-auto flex items-center justify-between border",
          SHELL,
          scrolled ? FLOATING : FLUSH,
        )}
      >
        <Link href="/" aria-label="Raven" className="inline-block">
          <Wordmark className={cn("transition-[font-size] duration-300", scrolled ? "text-[19px]" : "text-[21px]")} />
        </Link>

        <nav aria-label="Sections" className="hidden items-center gap-0.5 md:flex">
          {LINKS.map(({ id, label }) => {
            const on = active === id;
            return (
              <a
                key={id}
                href={`#${id}`}
                aria-current={on ? "location" : undefined}
                className={cn(
                  "inline-flex h-8 items-center rounded-[999px] px-3 text-[14px] transition-colors duration-150",
                  on ? "bg-card text-ink-1" : "text-ink-2 hover:bg-card hover:text-ink-1",
                )}
              >
                {label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center">
          <Link
            href="/login"
            className="hidden h-8 items-center rounded-[999px] px-3.5 text-[14px] font-medium text-ink-2 transition-colors duration-150 hover:bg-card hover:text-ink-1 sm:inline-flex"
          >
            Sign in
          </Link>
          <span aria-hidden className="mx-2 hidden h-4 w-px bg-rule sm:block" />
          <Link
            href="/register"
            className={cn(
              "inline-flex items-center rounded-[999px] bg-accent px-4 text-[14px] font-medium text-accent-ink",
              "transition-[background-color,height] duration-300 ease-out hover:bg-accent-hi",
              scrolled ? "h-9" : "h-10",
            )}
          >
            Start free
          </Link>
        </div>
      </div>
    </header>
  );
}
