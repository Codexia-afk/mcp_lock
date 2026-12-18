"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Pause, Play } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { CrosshairScope } from "@/components/ui/instrument-primitives";
import { type SyscallEventKind } from "@/lib/scene-config";
import { cn } from "@/lib/utils";
import { ContainmentCellFallback } from "./containment-cell-fallback";

const DynamicCellScene = dynamic(
  () => import("./containment-cell-scene").then((m) => m.ContainmentCellScene),
  { ssr: false },
);

export interface ContainmentCellProps {
  phase?: "assemble" | "running" | "condensing" | "locked";
  scrollProgress?: number;
  burstTrigger?: { kind: SyscallEventKind; nonce: number } | null;
  digestLabel?: string;
  compact?: boolean;
  showControls?: boolean;
  className?: string;
  onTriggerBurst?: (kind: SyscallEventKind) => void;
}

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function ContainmentCell({
  phase = "running",
  scrollProgress = 0.35,
  burstTrigger = null,
  digestLabel = "sha256:7b1e4c9a8d2e5f31a09d",
  compact = false,
  showControls = true,
  className,
  onTriggerBurst,
}: ContainmentCellProps) {
  const { resolvedTheme } = useTheme();
  const [webglReady, setWebglReady] = React.useState<boolean | null>(null);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [isMobile, setIsMobile] = React.useState(false);
  const [paused, setPaused] = React.useState(false);

  React.useEffect(() => {
    setWebglReady(detectWebGLSupport());
    if (typeof window.matchMedia === "function") {
      const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
      const mobileMq = window.matchMedia("(max-width: 767px)");
      const update = () => {
        setReducedMotion(rm.matches);
        setIsMobile(mobileMq.matches);
      };
      update();
      rm.addEventListener?.("change", update);
      mobileMq.addEventListener?.("change", update);
      return () => {
        rm.removeEventListener?.("change", update);
        mobileMq.removeEventListener?.("change", update);
      };
    }
  }, []);

  const showFallback = webglReady === false || reducedMotion;

  return (
    <div
      className={cn(
        "chamber-frame flex flex-col border border-line bg-surface/90 shadow-md",
        className,
      )}
    >
      {/* Instrument header rail */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-inset/70 px-3 py-2 font-mono text-[11px]">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-block size-2 rounded-xs",
              phase === "locked" ? "bg-signal" : "bg-primary",
            )}
            aria-hidden="true"
          />
          <span className="font-semibold tracking-wider text-ink">
            CHAMBER // {phase.toUpperCase()}
          </span>
          <span className="hidden text-muted sm:inline">UID 65532:65532</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-muted">CAP=NONE NET=NONE RO=1</span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume containment chamber animation" : "Pause containment chamber animation"}
            className="inline-flex min-h-7 items-center gap-1 rounded-xs border border-line bg-surface px-2 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-ink transition-colors hover:border-primary/60 hover:bg-inset"
          >
            {paused ? <Play className="size-3" aria-hidden="true" /> : <Pause className="size-3" aria-hidden="true" />}
            <span>{paused ? "Resume" : "Pause"}</span>
          </button>
        </div>
      </div>

      {/* Interactive 3D Viewport / Fallback Schematic */}
      <CrosshairScope
        label="CELL // PROBE"
        className={cn(
          "relative w-full overflow-hidden bg-inset/30",
          compact || isMobile ? "h-[300px]" : "h-[410px] lg:h-[450px]",
        )}
      >
        {/* Top-left technical annotation */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-3 z-20 hidden border-l-2 border-primary pl-2 font-mono text-[10px] leading-tight text-muted sm:block"
        >
          <div>ISOLATION: seccomp + cap-drop=ALL</div>
          <div>EGRESS: dropped at wall</div>
        </div>

        {/* Bottom-right digest corner readout */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 right-3 z-20 border border-line bg-canvas/85 px-2 py-1 font-mono text-[10px] text-ink backdrop-blur-xs"
        >
          {phase === "locked" ? "LOCKED // " : "TRACE // "}
          {digestLabel.slice(0, 19)}…
        </div>

        {webglReady === null ? (
          <ContainmentCellFallback
            phase={phase}
            lastBurst={burstTrigger?.kind}
            digestLabel={digestLabel}
            reducedMotion
            className="h-full border-0 bg-transparent"
          />
        ) : showFallback ? (
          <ContainmentCellFallback
            phase={phase}
            lastBurst={burstTrigger?.kind}
            digestLabel={digestLabel}
            reducedMotion={reducedMotion}
            className="h-full border-0 bg-transparent"
          />
        ) : (
          <DynamicCellScene
            phase={phase}
            scrollProgress={scrollProgress}
            burstTrigger={burstTrigger}
            paused={paused}
            reducedMotion={reducedMotion}
            compact={compact || isMobile}
            themeMode={resolvedTheme}
          />
        )}
      </CrosshairScope>

      {/* Telemetry & Manual Syscall Test Trigger Strip */}
      {showControls && (
        <div className="border-t border-line bg-surface px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
              Emit test syscall pulse:
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onTriggerBurst?.("file.read")}
                className="inline-flex min-h-7 items-center gap-1.5 rounded-xs border border-line bg-inset px-2 py-1 font-mono text-[11px] text-ink transition-colors hover:border-[#FFB020]"
              >
                <span className="size-2 rounded-full bg-[#FFB020]" aria-hidden="true" />
                file.read
              </button>
              <button
                type="button"
                onClick={() => onTriggerBurst?.("file.write")}
                className="inline-flex min-h-7 items-center gap-1.5 rounded-xs border border-line bg-inset px-2 py-1 font-mono text-[11px] text-ink transition-colors hover:border-primary"
              >
                <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
                file.write
              </button>
              <button
                type="button"
                onClick={() => onTriggerBurst?.("process.exec")}
                className="inline-flex min-h-7 items-center gap-1.5 rounded-xs border border-line bg-inset px-2 py-1 font-mono text-[11px] text-ink transition-colors hover:border-ink"
              >
                <span className="size-2 rounded-full border border-line bg-[#F5F7FA]" aria-hidden="true" />
                execve
              </button>
              <button
                type="button"
                onClick={() => onTriggerBurst?.("network.connect")}
                className="inline-flex min-h-7 items-center gap-1.5 rounded-xs border border-critical/40 bg-critical-soft px-2 py-1 font-mono text-[11px] text-critical transition-colors hover:border-critical"
              >
                <span className="size-2 rounded-full bg-critical" aria-hidden="true" />
                net:443 (BLOCKED)
              </button>
            </div>
          </div>
          <p className="sr-only">
            Containment chamber visualizes MCP server operations: amber particles represent file reads and writes,
            white sparks represent child processes, and red particles represent network connection attempts blocked at
            the sealed cell wall before condensing into a behavior.lock artifact.
          </p>
        </div>
      )}
    </div>
  );
}
