"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

function useReducedMotionOrCoarse(): boolean {
  const [disabled, setDisabled] = React.useState(true);
  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarse = window.matchMedia("(pointer: coarse)");
    const update = () => setDisabled(reduce.matches || coarse.matches);
    update();
    reduce.addEventListener?.("change", update);
    coarse.addEventListener?.("change", update);
    return () => {
      reduce.removeEventListener?.("change", update);
      coarse.removeEventListener?.("change", update);
    };
  }, []);
  return disabled;
}

export function MagneticButton({
  className,
  children,
  strength = 0.22,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { strength?: number }) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const disabledMotion = useReducedMotionOrCoarse();
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabledMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    setOffset({ x: Math.max(-8, Math.min(8, dx)), y: Math.max(-6, Math.min(6, dy)) });
  };

  return (
    <button
      ref={ref}
      type={props.type ?? "button"}
      onPointerMove={handleMove}
      onPointerLeave={() => setOffset({ x: 0, y: 0 })}
      style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}
      className={cn(
        "transition-transform duration-150 ease-out active:scale-[0.98]",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function MagneticLink({
  className,
  children,
  href,
  strength = 0.2,
  ...props
}: React.ComponentProps<typeof Link> & { strength?: number }) {
  const ref = React.useRef<HTMLAnchorElement>(null);
  const disabledMotion = useReducedMotionOrCoarse();
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });

  const handleMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (disabledMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    setOffset({ x: Math.max(-8, Math.min(8, dx)), y: Math.max(-6, Math.min(6, dy)) });
  };

  return (
    <Link
      ref={ref}
      href={href}
      onPointerMove={handleMove}
      onPointerLeave={() => setOffset({ x: 0, y: 0 })}
      style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}
      className={cn(
        "transition-transform duration-150 ease-out active:scale-[0.98]",
        className,
      )}
      {...props}
    >
      {children}
    </Link>
  );
}

const HEX_GLYPHS = "0123456789abcdef";

export function ScrambleHash({
  value,
  className,
  triggerKey,
}: {
  value: string;
  className?: string;
  triggerKey?: string | number;
}) {
  const [display, setDisplay] = React.useState(value);
  const reducedMotion = useReducedMotionOrCoarse();

  React.useEffect(() => {
    if (reducedMotion) {
      setDisplay(value);
      return;
    }
    let frame = 0;
    const totalFrames = 18;
    const prefixLen = value.startsWith("sha256:") ? 7 : 0;
    const interval = window.setInterval(() => {
      frame += 1;
      const lockedCount = prefixLen + Math.floor(((value.length - prefixLen) * frame) / totalFrames);
      let next = value.slice(0, lockedCount);
      for (let i = lockedCount; i < value.length; i += 1) {
        const ch = value[i];
        next += ch === "." || ch === ":" || ch === "-" ? ch : HEX_GLYPHS[(i * 7 + frame * 3) % 16];
      }
      setDisplay(next);
      if (frame >= totalFrames) {
        window.clearInterval(interval);
        setDisplay(value);
      }
    }, 28);

    return () => window.clearInterval(interval);
  }, [value, triggerKey, reducedMotion]);

  return (
    <span className={cn("font-mono tabular-nums", className)} aria-label={value}>
      {display}
    </span>
  );
}

export function CrosshairScope({
  children,
  className,
  label = "CELL // POINTER",
}: {
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const disabledMotion = useReducedMotionOrCoarse();
  const [coords, setCoords] = React.useState<{ x: number; y: number; nx: string; ny: string } | null>(null);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabledMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nx = ((x / Math.max(1, rect.width)) * 2 - 1).toFixed(2);
    const ny = (-(y / Math.max(1, rect.height)) * 2 + 1).toFixed(2);
    setCoords({ x, y, nx, ny });
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={onMove}
      onPointerLeave={() => setCoords(null)}
      className={cn("relative", coords && !disabledMotion ? "cursor-none" : "", className)}
    >
      {children}
      {coords && !disabledMotion ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 z-30"
          style={{ transform: `translate3d(${coords.x}px, ${coords.y}px, 0)` }}
        >
          <div className="relative -translate-x-1/2 -translate-y-1/2">
            <svg className="size-8 text-primary drop-shadow" viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="16" r="9" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
              <line x1="16" y1="0" x2="16" y2="9" stroke="currentColor" strokeWidth="1.2" />
              <line x1="16" y1="23" x2="16" y2="32" stroke="currentColor" strokeWidth="1.2" />
              <line x1="0" y1="16" x2="9" y2="16" stroke="currentColor" strokeWidth="1.2" />
              <line x1="23" y1="16" x2="32" y2="16" stroke="currentColor" strokeWidth="1.2" />
              <circle cx="16" cy="16" r="1.5" fill="currentColor" />
            </svg>
            <span className="ml-5 -mt-2 block whitespace-nowrap rounded-sm border border-line bg-canvas/90 px-1.5 py-0.5 font-mono text-[10px] text-ink">
              {label} [{coords.nx}, {coords.ny}]
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
