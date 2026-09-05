import * as React from "react";
import { cn } from "@/lib/cn";

export function Chip({ who, at, open, className }: { who: string; at: string; open?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-[7px] rounded-[999px] px-[9px] font-sans text-[12.5px] font-medium transition-colors duration-200",
        open ? "bg-accent text-accent-ink" : "bg-accent-tint text-accent",
        className,
      )}
    >
      {who}
      <span className="font-mono text-[11.5px] opacity-70">{at}</span>
    </span>
  );
}

export function Unfold({ open, openClassName, children }: { open: boolean; openClassName: string; children: React.ReactNode }) {
  return (
    <div className={cn("unfold", open && cn("on", openClassName))}>
      <div>{children}</div>
    </div>
  );
}

export function Quote({ text, size = 17, children }: { text: string; size?: 16 | 17; children?: React.ReactNode }) {
  return (
    <div className="border-l-2 border-accent-line pl-4">
      <q
        className={cn(
          "block font-serif font-light text-ink-1 italic [quotes:none]",
          size === 16 ? "text-[16px] leading-[1.5]" : "text-[17px] leading-[1.5]",
          children && "mb-2",
        )}
      >
        {text}
      </q>
      {children}
    </div>
  );
}
