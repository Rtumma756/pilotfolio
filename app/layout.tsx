import type { Metadata } from "next";
import { PaperProvider } from "../lib/store";
import { ToastProvider } from "../components/ui";
import DataEnvBanner from "../components/DataEnvBanner";
import { storageKey } from "../lib/data-env.mjs";
import "./globals.css";

export const metadata: Metadata = {
  title: "Strategy Lab (Beta) — DIY Portfolio Management · Paper-only, not investment advice",
  description:
    "Free Beta. Six sample/hypothetical AI-model portfolio strategies (premium-flagged for later, no billing in this Beta) on stale bundled sample data as of Nov 25, 2026 — not live AI picks. Paper-only (virtual money, no live orders), with 2-year backtests, time machine and self-tuning. A facilitator tool — not investment advice.",
};

// Isolation: theme key namespaced per data environment (production keeps
// the legacy key; ambiguous env = null = theme never read/written).
const THEME_KEY = storageKey("pilotfolio-theme");
const THEME_INIT = `(function(){try{var k=${JSON.stringify(THEME_KEY)};var t=k?localStorage.getItem(k):null;if(t!=='dark'&&t!=='light')t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-bs-theme',t);}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>
        <DataEnvBanner demoLabel="Paper-only demo data, not investment advice" />
        <PaperProvider>
          <ToastProvider>{children}</ToastProvider>
        </PaperProvider>
      </body>
    </html>
  );
}
