"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Github } from "@/components/icons/brand-icons";
import { BrandBadge } from "@/components/brand/brand-badge";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils";

const nav = [
  { label: "Product", href: "/product" },
  { label: "Features", href: "/features" },
  { label: "How it works", href: "/how-it-works" },
  { label: "Security", href: "/security" },
  { label: "Install", href: "/install" },
  { label: "Docs", href: "/docs" },
  { label: "FAQ", href: "/faq" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex min-h-14 max-w-7xl items-center gap-4 px-4 py-2 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 transition-opacity hover:opacity-90" aria-label="mcp-lock home">
          <BrandBadge size="md" />
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-base font-semibold tracking-tight text-ink">mcp-lock</span>
            <span className="hidden font-mono text-[10px] uppercase tracking-widest text-muted xl:inline">
              // v0.1.0
            </span>
          </div>
        </Link>

        <nav className="ml-6 hidden items-center gap-0.5 lg:flex" aria-label="Primary">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-sm px-2.5 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors",
                  active
                    ? "bg-inset text-primary font-semibold border border-line"
                    : "text-muted hover:text-ink border border-transparent",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <a
            href="https://github.com/Codexia-afk/mcp_lock"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub repository"
            title="GitHub repository"
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-sm border border-line bg-surface text-ink transition-colors hover:border-primary/50 hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Github className="size-4" aria-hidden="true" />
          </a>
          <Link
            href="/app"
            className="hidden rounded-sm border border-line bg-surface px-3 py-1.5 font-mono text-xs font-medium uppercase tracking-wider text-ink transition-colors hover:border-primary/60 hover:bg-inset sm:inline-flex"
          >
            Ledger
          </Link>
          <Link
            href="/install"
            className="hidden rounded-sm bg-primary px-3.5 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-ink)] transition-colors hover:bg-primary-hover sm:inline-flex"
          >
            Seal Server
          </Link>
          <ThemeToggle />
          <button
            type="button"
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-sm border border-line bg-surface text-ink lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Toggle navigation menu"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <nav className="border-t border-line bg-canvas px-4 py-3 lg:hidden" aria-label="Mobile">
          <div className="flex flex-col gap-1">
            {nav.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-sm px-3 py-2 font-mono text-xs uppercase tracking-wider",
                    active ? "bg-inset text-primary font-semibold" : "text-muted hover:bg-inset hover:text-ink",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line pt-3">
              <Link
                href="/app"
                className="rounded-sm border border-line bg-surface px-3 py-2 text-center font-mono text-xs font-medium uppercase tracking-wider text-ink"
              >
                Ledger
              </Link>
              <Link
                href="/install"
                className="rounded-sm bg-primary px-3 py-2 text-center font-mono text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-ink)]"
              >
                Seal Server
              </Link>
            </div>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
