import type { Metadata, Viewport } from "next";
// Self-hosted fonts (no runtime call to Google) — faster on slow rural networks.
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/fraunces";
// Indic scripts: correct conjunct shaping even on phones without system fonts.
import "@fontsource-variable/noto-sans-telugu";
import "@fontsource-variable/noto-sans-devanagari";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "AgriSmart AI — Smart Farming. Healthy Crops. Better Future.", template: "%s · AgriSmart AI" },
  description:
    "AI-assisted crop disease identification, crop guidance, weather-aware farm advice and a multilingual assistant for farmers across India.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#163320",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
