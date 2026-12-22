import type { NextConfig } from "next";

// Audit fix 2026-12-22, reconciled onto main (landing at /, app at /app,
// Genie voice helper) the same day: security headers on every route
// (landing, /app, and the Genie API routes).
// Code audit of the reconciled tree: strategy/paper data is bundled sample
// data, but Genie (main, Dec 5-6) is a real voice feature and needs exactly:
//   - microphone for Talk (getUserMedia + SpeechRecognition) -> mic=(self);
//     camera/geolocation/etc. stay denied outright.
//   - same-origin fetch to /api/genie-live-token and /api/genie-tts
//     (server-side routes; the Gemini key never reaches the browser).
//   - a WebSocket from the browser to Gemini Live
//     (wss://generativelanguage.googleapis.com) using the short-lived
//     token from /api/genie-live-token -> the single external connect-src.
//   - a blob: AudioWorklet module for mic capture resampling
//     (lib/genie-live.ts) -> worker-src 'self' blob:.
// Nothing else external: no other origins, no camera, no geolocation.
// 'unsafe-inline' is required for script-src (Next.js inline bootstrap +
// the inline theme-init script in app/layout.tsx) and style-src (inline
// style props throughout the components); eval is never allowed.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self' wss://generativelanguage.googleapis.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), bluetooth=(), serial=(), midi=(), display-capture=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default nextConfig;
