import type { Metadata } from "next";
import { PaperProvider } from "../lib/store";
import { ToastProvider } from "../components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "Strategy Lab (Beta) — DIY Portfolio Management · Paper-only, not investment advice",
  description:
    "Free Beta. Six sample/hypothetical AI-model portfolio strategies (premium-flagged for later, no billing in this Beta) on stale bundled sample data as of Nov 25, 2026 — not live AI picks. Paper-only (virtual money, no live orders), with 2-year backtests, time machine and self-tuning. A facilitator tool — not investment advice.",
};

const THEME_INIT = `(function(){try{var t=localStorage.getItem('pilotfolio-theme');if(!t)t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-bs-theme',t);}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>
        <PaperProvider>
          <ToastProvider>{children}</ToastProvider>
        </PaperProvider>
      </body>
    </html>
  );
}
