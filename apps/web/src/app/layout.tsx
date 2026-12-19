import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ThemeScript } from "@/components/theme/theme-script";
import { SiteShell } from "@/components/layout/site-shell";
import { SmoothScroll } from "@/components/motion/smooth-scroll";

const rawSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const configuredBasePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const siteOrigin = new URL(rawSiteUrl).origin;
const ogImageUrl = `${rawSiteUrl}${rawSiteUrl.endsWith(configuredBasePath) ? "" : configuredBasePath}/og`;

export const metadata: Metadata = {
  title: {
    default: "mcp-lock — Don't trust the description. Watch the behavior.",
    template: "%s — mcp-lock",
  },
  description:
    "mcp-lock executes MCP servers inside an isolated containment cell, records every filesystem read, write, network attempt, and subprocess into behavior.lock, and enforces semantic CI exit codes.",
  keywords: [
    "MCP security",
    "Model Context Protocol",
    "behavioral lockfile",
    "runtime security",
    "MCP server safety",
    "AI tool permissions",
  ],
  metadataBase: new URL(siteOrigin),
  alternates: {
    canonical: rawSiteUrl,
  },
  openGraph: {
    type: "website",
    url: rawSiteUrl,
    siteName: "mcp-lock",
    title: "mcp-lock — Know what your AI tools actually do",
    description:
      "Behavioral evidence, reviewed permission lockfiles, and author-side trust for Model Context Protocol (MCP) servers.",
    locale: "en_US",
    images: [
      {
        url: ogImageUrl,
        width: 1200,
        height: 630,
        alt: "mcp-lock — Know what your AI tools actually do",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "mcp-lock — Know what your AI tools actually do",
    description:
      "The behavioral lockfile for MCP servers. Observe runtime behavior, record permissions, catch unexpected changes.",
    images: [ogImageUrl],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <ThemeScript />
      </head>
      <body className="font-sans antialiased bg-canvas text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:border focus:border-line focus:bg-primary focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-semibold focus:text-[var(--color-primary-ink)]"
        >
          Skip to content
        </a>
        <ThemeProvider>
          <SmoothScroll />
          <SiteShell>{children}</SiteShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
