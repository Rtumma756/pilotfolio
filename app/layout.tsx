import type { Metadata } from "next";
import { PaperProvider } from "../lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pilotfolio — DIY Portfolio Management",
  description:
    "Free and premium AI-model portfolio strategies in one place. Paper-only, with 2-year backtests, time machine and self-tuning. A facilitator tool — not investment advice.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <PaperProvider>{children}</PaperProvider>
      </body>
    </html>
  );
}
