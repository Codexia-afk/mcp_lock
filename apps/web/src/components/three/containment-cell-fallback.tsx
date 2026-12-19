"use client";

import * as React from "react";
import type { SyscallEventKind } from "@/lib/scene-config";
import { cn } from "@/lib/utils";

export function ContainmentCellFallback({
  phase = "running",
  lastBurst,
  digestLabel = "sha256:7b1e4c9a8d2e5f31a09d",
  reducedMotion = false,
  className,
}: {
  phase?: "assemble" | "running" | "condensing" | "locked";
  lastBurst?: SyscallEventKind | null;
  digestLabel?: string;
  reducedMotion?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-sm border border-line bg-inset/60 p-6 font-mono",
        className,
      )}
      role="img"
      aria-label={`Containment cell schematic in ${phase} phase showing isolated MCP server under ${
        lastBurst ?? "multi-syscall"
      } telemetry`}
    >
      <svg
        viewBox="0 0 360 320"
        className="h-full max-h-[300px] w-full max-w-[340px]"
        aria-hidden="true"
      >
        {/* Calibrated radial reticle */}
        <circle cx="180" cy="150" r="118" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeDasharray="3 5" />
        <circle cx="180" cy="150" r="88" fill="none" stroke="currentColor" strokeOpacity="0.22" />
        <line x1="180" y1="16" x2="180" y2="284" stroke="currentColor" strokeOpacity="0.12" />
        <line x1="40" y1="150" x2="320" y2="150" stroke="currentColor" strokeOpacity="0.12" />

        {/* Hexagonal glass cell walls */}
        <polygon
          points="180,38 276,94 276,206 180,262 84,206 84,94"
          fill="var(--color-primary-soft)"
          fillOpacity="0.35"
          stroke="var(--color-primary)"
          strokeWidth="1.75"
        />
        <polygon
          points="180,58 258,104 258,196 180,242 102,196 102,104"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.3"
          strokeWidth="1"
        />

        {/* Suspended MCP core */}
        <polygon
          points="180,116 210,150 180,184 150,150"
          fill="var(--color-primary)"
          fillOpacity={phase === "locked" ? "0.4" : "0.85"}
          stroke="var(--color-ink)"
          strokeWidth="1.5"
          className={!reducedMotion && phase === "running" ? "animate-pulse" : ""}
        />

        {/* Syscall particle vectors */}
        {/* file.read -> warm amber */}
        <line x1="180" y1="150" x2="112" y2="114" stroke="#FFB020" strokeWidth="1.5" strokeDasharray="4 3" />
        <circle cx="112" cy="114" r="4" fill="#FFB020" />
        <text x="50" y="102" fontSize="9" fill="currentColor" opacity="0.8">openat (read)</text>

        {/* file.write -> bright orange-amber */}
        <line x1="180" y1="150" x2="246" y2="122" stroke="#FF6A1A" strokeWidth="1.75" />
        <circle cx="246" cy="122" r="4.5" fill="#FF6A1A" />
        <text x="242" y="110" fontSize="9" fill="currentColor" opacity="0.8">write</text>

        {/* process.exec -> crisp white spark */}
        <polyline points="180,150 198,94 214,78" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="214" cy="78" r="3" fill="currentColor" />
        <text x="218" y="75" fontSize="9" fill="currentColor" opacity="0.8">execve</text>

        {/* network.connect -> red collision killed at wall */}
        <line x1="180" y1="150" x2="276" y2="188" stroke="#FF3B30" strokeWidth="2" />
        <line x1="270" y1="180" x2="282" y2="196" stroke="#FF3B30" strokeWidth="2" />
        <line x1="282" y1="180" x2="270" y2="196" stroke="#FF3B30" strokeWidth="2" />
        <text x="236" y="212" fontSize="9" fill="#FF3B30" fontWeight="600">connect BLOCKED</text>

        {/* Condensed behavior.lock slab */}
        <g transform={phase === "locked" || phase === "condensing" ? "translate(0, -14)" : "translate(0, 0)"}>
          <rect
            x="128"
            y="246"
            width="104"
            height="26"
            rx="2"
            fill="var(--color-surface)"
            stroke={phase === "locked" ? "var(--color-primary)" : "var(--color-line)"}
            strokeWidth={phase === "locked" ? "2" : "1.2"}
          />
          <text x="180" y="263" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--color-ink)">
            behavior.lock
          </text>
        </g>
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[11px] text-muted">
        <span className="border border-line bg-surface px-2 py-0.5 text-ink">
          PHASE: {phase.toUpperCase()}
        </span>
        <span className="border border-line bg-surface px-2 py-0.5">{digestLabel.slice(0, 22)}...</span>
      </div>
    </div>
  );
}
