import { cn } from "@/lib/utils";

export function Badge({
  className,
  variant = "neutral",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: "neutral" | "primary" | "success" | "warning" | "critical" | "info" }) {
  const variants: Record<string, string> = {
    neutral: "border-line bg-surface text-muted",
    primary: "border-primary/40 bg-primary-soft text-primary",
    success: "border-signal/40 bg-signal/10 text-signal",
    warning: "border-warning/40 bg-warning-soft text-warning",
    critical: "border-critical/40 bg-critical-soft text-critical",
    info: "border-primary/40 bg-primary-soft text-primary",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider leading-5",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

export function StatusDot({ status, className }: { status: string; className?: string }) {
  const colors = {
    pass: "bg-signal",
    allowed: "bg-signal",
    complete: "bg-signal",
    review: "bg-warning",
    denied: "bg-critical",
    incomplete: "bg-warning",
    error: "bg-critical",
  } as const;
  return <span className={cn("inline-block size-2 rounded-full", colors[status as keyof typeof colors] ?? "bg-muted", className)} aria-hidden="true" />;
}
