import type { Metadata } from "next";
import { PaperProvider } from "../lib/store";
import { ToastProvider } from "../components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "Portfolio Builder (Beta) — DIY Portfolio Management · Paper-only, not investment advice",
  description:
    "Beta. Free and premium AI-model portfolio strategies in one place. Paper-only (virtual money, no live orders), with 2-year backtests, time machine and self-tuning. A facilitator tool — not investment advice.",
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
