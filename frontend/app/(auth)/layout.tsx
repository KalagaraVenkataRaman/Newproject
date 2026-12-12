import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/brand/Logo";

const POINTS = [
  "Check crop photos for disease in seconds",
  "Weather-based spraying and irrigation advice",
  "Reports in English, हिन्दी and తెలుగు",
  "Private by default — only you see your data",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-forest-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <svg className="absolute inset-0 h-full w-full opacity-[0.08]" aria-hidden preserveAspectRatio="none" viewBox="0 0 600 800">
          {Array.from({ length: 16 }).map((_, i) => (
            <path key={i} d={`M${-200 + i * 60} 800 Q ${150 + i * 30} 400 ${300 + i * 50} 0`} stroke="#97cf4f" strokeWidth="1.4" fill="none" />
          ))}
        </svg>
        <div className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-leaf-500/25 blur-3xl" aria-hidden />
        <Link href="/" className="relative w-fit rounded-lg"><Logo tone="light" /></Link>
        <div className="relative">
          <h2 className="font-display text-4xl font-semibold leading-tight xl:text-5xl">
            Healthy crops start with <span className="text-leaf-400">early answers.</span>
          </h2>
          <ul className="mt-10 space-y-4">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-forest-100">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-leaf-400" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-forest-400">Smart Farming. Healthy Crops. Better Future.</p>
      </aside>

      {/* Form panel */}
      <main id="main" className="flex flex-col bg-canvas">
        <div className="flex items-center justify-between p-5 lg:hidden">
          <Link href="/" className="rounded-lg"><Logo /></Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12 pt-4 sm:px-8 lg:py-12">
          <div className="w-full max-w-[420px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
