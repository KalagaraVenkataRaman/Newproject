import { cn } from "@/lib/utils";

interface LogoMarkProps {
  className?: string;
  /** "light" for dark backgrounds (sidebar/nav), "dark" for light backgrounds */
  tone?: "light" | "dark";
}

/**
 * AgriSmart mark: a leaf whose midrib and veins become a circuit trace ending in
 * nodes — agriculture + technology + AI in one shape. Pure SVG, scales cleanly.
 */
export function LogoMark({ className, tone = "dark" }: LogoMarkProps) {
  const leaf = tone === "light" ? "#97cf4f" : "#2d663c";
  const trace = tone === "light" ? "#0c1f13" : "#ffffff";
  return (
    <svg viewBox="0 0 48 48" className={cn("h-9 w-9", className)} aria-hidden="true" focusable="false">
      <path
        d="M24 3C12 9 6 19 7.5 30.5 8.6 39 15 45 24 45s15.4-6 16.5-14.5C42 19 36 9 24 3Z"
        fill={leaf}
      />
      {/* midrib as circuit trunk */}
      <path d="M24 12v28" stroke={trace} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      {/* veins as circuit branches */}
      <path
        d="M24 20l-6.5 5.5H14M24 20l6.5 5.5H34M24 30l-5 4h-4M24 30l5 4h4"
        stroke={trace}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* AI nodes */}
      <circle cx="13.5" cy="25.5" r="2.1" fill={trace} />
      <circle cx="34.5" cy="25.5" r="2.1" fill={trace} />
      <circle cx="14.5" cy="34" r="1.8" fill={trace} />
      <circle cx="33.5" cy="34" r="1.8" fill={trace} />
      <circle cx="24" cy="11.5" r="2.4" fill={trace} />
    </svg>
  );
}

interface LogoProps extends LogoMarkProps {
  showTagline?: boolean;
}

export function Logo({ className, tone = "dark", showTagline = false }: LogoProps) {
  const text = tone === "light" ? "text-white" : "text-forest-900";
  const accent = tone === "light" ? "text-leaf-400" : "text-leaf-600";
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark tone={tone} />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display text-xl font-semibold tracking-tight", text)}>
          AgriSmart <span className={accent}>AI</span>
        </span>
        {showTagline && (
          <span className={cn("mt-1 text-[11px] font-medium", tone === "light" ? "text-forest-200" : "text-ink-muted")}>
            Smart Farming. Healthy Crops. Better Future.
          </span>
        )}
      </span>
      <span className="sr-only">AgriSmart AI</span>
    </span>
  );
}
