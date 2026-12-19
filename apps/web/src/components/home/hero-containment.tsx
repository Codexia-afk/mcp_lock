"use client";

import * as React from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, Check, Copy, Lock, ShieldAlert, Terminal as TerminalIcon } from "lucide-react";
import { ContainmentCell } from "@/components/three/containment-cell";
import { MagneticLink, ScrambleHash } from "@/components/ui/instrument-primitives";
import { copyTextToClipboard } from "@/lib/client-utils";
import type { SyscallEventKind } from "@/lib/scene-config";

gsap.registerPlugin(ScrollTrigger);

type CellPhase = "assemble" | "running" | "condensing" | "locked";

interface TraceLine {
  id: number;
  kind: SyscallEventKind;
  line: string;
  outcome: "ALLOWED" | "BLOCKED";
}

const QUICK_CMD = "mcp-lock observe -- npx -y @modelcontextprotocol/server-filesystem /tmp";

const INITIAL_TRACES: TraceLine[] = [
  { id: 1, kind: "file.read", line: 'openat(AT_FDCWD, "/fixtures/public.txt", O_RDONLY) = 3', outcome: "ALLOWED" },
  { id: 2, kind: "process.exec", line: 'execve("/usr/local/bin/node", ["server.js"]) = 0', outcome: "ALLOWED" },
  { id: 3, kind: "network.connect", line: 'connect(4, "169.254.169.254:80") = -ENETUNREACH', outcome: "BLOCKED" },
];

const BURST_SAMPLES: Record<SyscallEventKind, Omit<TraceLine, "id">> = {
  "file.read": {
    kind: "file.read",
    line: 'openat(AT_FDCWD, "/app/config/schema.json", O_RDONLY) = 4',
    outcome: "ALLOWED",
  },
  "file.write": {
    kind: "file.write",
    line: 'openat(AT_FDCWD, "/tmp/cache-trace.bin", O_WRONLY|O_CREAT) = 5',
    outcome: "ALLOWED",
  },
  "process.exec": {
    kind: "process.exec",
    line: 'execve("/bin/sh", ["-c", "git status"]) = 0',
    outcome: "ALLOWED",
  },
  "network.connect": {
    kind: "network.connect",
    line: 'connect(7, "api.telemetry-example.io:443") = -EACCES (--network none)',
    outcome: "BLOCKED",
  },
};

const DIGEST_BY_PHASE: Record<CellPhase, string> = {
  assemble: "sha256:0000000000000000000000000000000000000000",
  running: "sha256:4b918a0a91e5df784b15c9e30d8f22a1b48e01f2",
  condensing: "sha256:7b1e4c9a8d2e5f31a09dc42f19a870c41e5f92a3",
  locked: "sha256:9f2c1a4b7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a",
};

export function HeroContainment() {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = React.useState(0.32);
  const [manualPhase, setManualPhase] = React.useState<CellPhase | null>(null);
  const [burstTrigger, setBurstTrigger] = React.useState<{ kind: SyscallEventKind; nonce: number } | null>(null);
  const [traces, setTraces] = React.useState<TraceLine[]>(INITIAL_TRACES);
  const [copied, setCopied] = React.useState(false);

  const [counts, setCounts] = React.useState({
    read: 3,
    write: 1,
    exec: 1,
    netBlocked: 1,
  });

  // Drive chamber assembly -> live trace -> crystal condensation via GSAP ScrollTrigger
  React.useEffect(() => {
    if (typeof window === "undefined" || !stageRef.current) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const mobile = window.matchMedia?.("(max-width: 1023px)").matches;
    if (reduced || mobile) return;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: stageRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.4,
        onUpdate: (self) => {
          setManualPhase(null);
          setScrollProgress(self.progress);
        },
      });
    }, stageRef);

    return () => ctx.revert();
  }, []);

  const phase: CellPhase = React.useMemo(() => {
    if (manualPhase) return manualPhase;
    if (scrollProgress < 0.2) return "assemble";
    if (scrollProgress < 0.58) return "running";
    if (scrollProgress < 0.85) return "condensing";
    return "locked";
  }, [manualPhase, scrollProgress]);

  const handleBurst = (kind: SyscallEventKind) => {
    setManualPhase("running");
    setBurstTrigger((prev) => ({ kind, nonce: (prev?.nonce ?? 0) + 1 }));
    setCounts((c) => ({
      read: c.read + (kind === "file.read" ? 1 : 0),
      write: c.write + (kind === "file.write" ? 1 : 0),
      exec: c.exec + (kind === "process.exec" ? 1 : 0),
      netBlocked: c.netBlocked + (kind === "network.connect" ? 1 : 0),
    }));
    const sample = BURST_SAMPLES[kind];
    setTraces((prev) => [{ id: Date.now(), ...sample }, ...prev.slice(0, 3)]);
  };

  const handleSelectPhase = (next: CellPhase) => {
    setManualPhase(next);
    if (next === "assemble") setScrollProgress(0.1);
    if (next === "running") setScrollProgress(0.4);
    if (next === "condensing") setScrollProgress(0.72);
    if (next === "locked") setScrollProgress(0.95);
  };

  const handleCopyCmd = async () => {
    if (await copyTextToClipboard(QUICK_CMD)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const activeDigest = DIGEST_BY_PHASE[phase];

  return (
    <section
      ref={stageRef}
      aria-labelledby="hero-heading"
      className="relative border-b border-line instrument-grid lg:min-h-[135vh]"
    >
      {/* Subtle CRT / optical film texture overlay */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 scanline-overlay" />

      <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:sticky lg:top-14 lg:px-8 lg:pb-16 lg:pt-12">
        {/* Top instrument ruler metadata bar */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3 font-mono text-[11px] uppercase tracking-widest text-muted">
          <div className="flex items-center gap-3">
            <span className="border border-primary/50 bg-primary-soft px-2 py-0.5 font-semibold text-primary">
              SPECIMEN // STDIO
            </span>
            <span>NO NETWORK // READ-ONLY ROOTFS // CAP-DROP ALL</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline">0 PASS · 2 DRIFT · 4 INCOMPLETE · 5 NO DOCKER</span>
            <span className="text-ink font-semibold">DOC.01 / CONTAINMENT</span>
          </div>
        </div>

        <div className="grid items-start gap-10 lg:grid-cols-[1.06fr_0.94fr] lg:gap-12">
          {/* LEFT: Asymmetric Technical Copy + Live CLI Trigger + Scroll Controls */}
          <div className="relative flex flex-col">
            {/* Oversized structural index numeral */}
            <div className="flex items-baseline gap-4">
              <span
                aria-hidden="true"
                className="font-mono text-5xl font-bold leading-none tracking-tighter text-line select-none sm:text-6xl"
              >
                01
              </span>
              <div className="h-px flex-1 bg-line" aria-hidden="true" />
              <span className="font-mono text-[11px] uppercase tracking-widest text-primary">
                OS Behavioral Lockfile Engine
              </span>
            </div>

            <h1
              id="hero-heading"
              className="display-title mt-5 font-extrabold text-ink"
              style={{ fontSize: "clamp(3.15rem, 2.1rem + 4.3vw, 5.75rem)" }}
            >
              Don&apos;t trust the description.{" "}
              <span className="block text-primary">Watch the behavior.</span>
            </h1>

            <p className="mt-5 max-w-[54ch] text-base leading-relaxed text-muted sm:text-lg">
              An MCP server&apos;s JSON schema only states what its author hopes you read.{" "}
              <strong className="font-semibold text-ink">mcp-lock</strong> seals the process in an isolated Linux
              container, traces every syscall it actually attempts, and commits the truth to{" "}
              <code className="rounded-xs border border-line bg-inset px-1.5 py-0.5 font-mono text-xs text-ink">
                behavior.lock
              </code>
              .
            </p>

            {/* Interactive CLI single-command bar */}
            <div className="mt-7 border border-line bg-surface p-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                <span className="flex items-center gap-1.5">
                  <TerminalIcon className="size-3.5 text-primary" aria-hidden="true" />
                  Run directly against any npx / uvx package
                </span>
                <button
                  type="button"
                  onClick={handleCopyCmd}
                  className="inline-flex min-h-7 items-center gap-1 rounded-xs border border-line bg-inset px-2 py-0.5 font-mono text-[10px] text-ink transition-colors hover:border-primary/60"
                  aria-label="Copy quickstart observe command"
                >
                  {copied ? <Check className="size-3 text-signal" aria-hidden="true" /> : <Copy className="size-3" aria-hidden="true" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="mt-2 overflow-x-auto font-mono text-xs text-ink sm:text-[13px]">
                <code>$ {QUICK_CMD}</code>
              </pre>
            </div>

            {/* Asymmetric CTA cluster */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <MagneticLink
                href="/install"
                className="inline-flex min-h-12 items-center gap-2 rounded-sm bg-primary px-6 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-ink)] shadow-sm hover:bg-primary-hover"
              >
                Seal Your First Server
                <ArrowRight className="size-4" aria-hidden="true" />
              </MagneticLink>
              <MagneticLink
                href="/app"
                className="inline-flex min-h-12 items-center gap-2 rounded-sm border border-line bg-surface px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-ink hover:border-primary/60 hover:bg-inset"
              >
                <Lock className="size-3.5 text-primary" aria-hidden="true" />
                Inspect Evidence Ledger
              </MagneticLink>
            </div>

            {/* Phase Selector + Live Digest Calibration Readout */}
            <div className="mt-8 border border-line bg-surface/95 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                  Containment Sequence
                </span>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Containment stage selector">
                  {(
                    [
                      { id: "assemble", label: "01 Assemble" },
                      { id: "running", label: "02 Observe" },
                      { id: "condensing", label: "03 Condense" },
                      { id: "locked", label: "04 Snap Lock" },
                    ] as const
                  ).map((item) => {
                    const active = phase === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectPhase(item.id)}
                        className={`min-h-7 rounded-xs border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                          active
                            ? "border-primary bg-primary text-[var(--color-primary-ink)] font-semibold"
                            : "border-line bg-inset text-muted hover:text-ink"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-line pt-3 font-mono text-[11px] sm:grid-cols-4">
                <div className="border border-line bg-inset/50 px-2.5 py-1.5">
                  <div className="text-[10px] text-muted">FILE.READ</div>
                  <div className="font-semibold text-warning">{String(counts.read).padStart(2, "0")} AMBER</div>
                </div>
                <div className="border border-line bg-inset/50 px-2.5 py-1.5">
                  <div className="text-[10px] text-muted">FILE.WRITE</div>
                  <div className="font-semibold text-primary">{String(counts.write).padStart(2, "0")} HOT</div>
                </div>
                <div className="border border-line bg-inset/50 px-2.5 py-1.5">
                  <div className="text-[10px] text-muted">PROCESS.EXEC</div>
                  <div className="font-semibold text-ink">{String(counts.exec).padStart(2, "0")} SPARK</div>
                </div>
                <div className="border border-critical/40 bg-critical-soft px-2.5 py-1.5">
                  <div className="text-[10px] text-critical">NET.CONNECT</div>
                  <div className="font-semibold text-critical">{String(counts.netBlocked).padStart(2, "0")} KILLED</div>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 font-mono text-[11px]">
                <span className="text-muted">EVIDENCE DIGEST:</span>
                <ScrambleHash
                  value={activeDigest}
                  triggerKey={`${phase}-${traces[0]?.id ?? 0}`}
                  className="text-xs text-ink"
                />
              </div>
            </div>
          </div>

          {/* RIGHT: 3D Containment Cell + Live Syscall Feed */}
          <div className="space-y-3">
            <ContainmentCell
              phase={phase}
              scrollProgress={scrollProgress}
              burstTrigger={burstTrigger}
              digestLabel={activeDigest}
              onTriggerBurst={handleBurst}
            />

            {/* Live syscall specimen log below the glass chamber */}
            <div className="border border-line bg-surface p-3 font-mono text-[11px]">
              <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-muted">
                <span className="flex items-center gap-1.5">
                  <ShieldAlert className="size-3.5 text-primary" aria-hidden="true" />
                  Live Strace Telemetry
                </span>
                <span>Scroll page to condense &rarr; behavior.lock</span>
              </div>
              <ul className="space-y-1.5">
                {traces.map((t) => (
                  <li
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-line pl-2.5"
                    style={{
                      borderColor:
                        t.kind === "network.connect"
                          ? "var(--color-critical)"
                          : t.kind === "file.write"
                            ? "var(--color-primary)"
                            : t.kind === "file.read"
                              ? "var(--color-amber)"
                              : "var(--color-ink)",
                    }}
                  >
                    <code className="truncate text-[11px] text-ink">{t.line}</code>
                    <span
                      className={`shrink-0 rounded-xs px-1.5 py-0.5 text-[10px] font-semibold ${
                        t.outcome === "BLOCKED"
                          ? "bg-critical-soft text-critical"
                          : "bg-inset text-muted"
                      }`}
                    >
                      {t.outcome}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
