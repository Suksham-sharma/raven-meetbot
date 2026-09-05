"use client";

import * as React from "react";
import Image from "next/image";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { GoogleMark } from "@/components/brand/google-mark";
import { cn } from "@/lib/cn";
import { Ribbons } from "./ribbons";
import { CONTAINER, GRAIN, PRIMARY } from "./tokens";

const HERO_PLATE = "/landing/hero-plate.jpg";

export function Hero() {
  const ref = React.useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const plateY = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 90]);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : -40]);
  const copyOpacity = useTransform(scrollYProgress, [0, 0.6], [1, reduced ? 1 : 0.2]);

  return (
    <section ref={ref} className="relative flex min-h-[calc(100dvh-4rem)] flex-col overflow-hidden">
      <motion.div aria-hidden className="pointer-events-none absolute inset-x-0 top-[44%] bottom-0" style={{ y: plateY }}>
        <Image
          src={HERO_PLATE}
          alt=""
          fill
          priority
          quality={92}
          sizes="100vw"
          className="object-cover object-[center_62%]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,var(--color-paper)_0%,rgb(248_246_241/0.85)_18%,rgb(248_246_241/0.35)_42%,transparent_70%)]" />
      </motion.div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-40 bg-gradient-to-b from-transparent to-rail" />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: GRAIN, opacity: 0.03 }} />

      <motion.div
        className={cn(CONTAINER, "relative z-[2] pt-10 text-center sm:pt-12 lg:pt-11")}
        style={{ y: copyY, opacity: copyOpacity }}
      >
        <h1 className="mx-auto max-w-[1000px] font-serif text-[44px] leading-[0.96] font-normal tracking-[-0.038em] text-balance sm:text-[64px] lg:text-[88px]">
          {["A", "notetaker", "for", "your"].map((w, i) => (
            <span key={w} className="hero-rise inline-block" style={{ animationDelay: `${i * 50}ms` }}>
              {w}&nbsp;
            </span>
          ))}
          <br />
          <span className="hero-rise inline-block" style={{ animationDelay: "220ms" }}>
            <em className="font-light italic">Google Meet calls.</em>
          </span>
        </h1>
        <p
          className="hero-rise mx-auto mt-6 max-w-[580px] text-[16.5px] leading-[1.7] text-ink-2 sm:text-[17.5px]"
          style={{ animationDelay: "320ms" }}
        >
          Raven joins the call, takes the notes, and keeps a list of who promised what. When there&rsquo;s a
          ticket or a Slack message to send, it writes the draft and you hit approve.
        </p>
        <div
          className="hero-rise mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-4"
          style={{ animationDelay: "400ms" }}
        >
          <a href="/api/v1/auth/google" className={PRIMARY}>
            <GoogleMark />
            Continue with Google
          </a>
          <a
            href="#join"
            className="group inline-flex items-center gap-1.5 text-[15px] font-medium text-ink-2 transition-colors duration-150 hover:text-accent"
          >
            See how it works
            <ArrowRight size={14} className="transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
          </a>
        </div>
        <p className="hero-rise mt-4 text-[13px] text-ink-3" style={{ animationDelay: "460ms" }}>
          The first two meetings are free. Raven is visible in every call.
        </p>
      </motion.div>

      <div className="relative z-[3] mt-auto h-[280px] sm:h-[320px]">
        <Ribbons />
      </div>
    </section>
  );
}
