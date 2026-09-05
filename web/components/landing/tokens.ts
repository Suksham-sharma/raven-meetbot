import { cn } from "@/lib/cn";

export const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23p)'/%3E%3C/svg%3E\")";

export const EYEBROW = "text-[11.5px] font-semibold uppercase tracking-[0.11em] text-ink-3";

export const PRIMARY = cn(
  "inline-flex h-11 items-center justify-center gap-2.5 rounded-[999px] px-6",
  "bg-accent text-[15px] font-medium text-accent-ink",
  "transition-[background-color] duration-150 ease-out hover:bg-accent-hi",
  "active:scale-[0.985]",
);

export const CONTAINER = "mx-auto w-full max-w-[1180px] px-6 sm:px-10";
