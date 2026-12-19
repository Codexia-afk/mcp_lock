"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

const MOBILE_APP_LINKS = [
  { label: "Overview", href: "/app" },
  { label: "Projects", href: "/app/projects" },
  { label: "MCP Servers", href: "/app/servers" },
  { label: "Scans", href: "/app/scans" },
  { label: "Lockfiles", href: "/app/lockfiles" },
  { label: "Compare", href: "/app/compare" },
  { label: "Policies", href: "/app/policies" },
  { label: "Activity", href: "/app/activity" },
  { label: "Settings", href: "/app/settings" },
  { label: "Team", href: "/app/team" },
];

export function AppMobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Toggle workspace navigation"
        className="inline-flex size-9 items-center justify-center rounded-md border border-line bg-surface text-ink"
      >
        {open ? <X className="size-4" /> : <Menu className="size-4" />}
      </button>

      {open ? (
        <nav
          aria-label="Mobile workspace"
          className="absolute inset-x-0 top-16 z-40 border-b border-line bg-surface px-4 py-3 shadow-md"
        >
          <div className="grid grid-cols-2 gap-1.5">
            {MOBILE_APP_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    active ? "bg-inset text-ink font-semibold" : "text-muted hover:bg-inset hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
