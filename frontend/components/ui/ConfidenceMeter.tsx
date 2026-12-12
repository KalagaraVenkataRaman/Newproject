import type { ConfidenceBand } from "@/types";
import { cn, formatPercent } from "@/lib/utils";

const bandCopy: Record<ConfidenceBand, { label: string; help: string; bar: string; text: string }> = {
  likely: {
    label: "Likely match",
    help: "The model is fairly confident. Still confirm before spending on treatment.",
    bar: "bg-forest-600",
    text: "text-forest-700",
  },
  possible: {
    label: "Possible match",
    help: "The model is not sure. Take another clear photo or ask an expert.",
    bar: "bg-wheat-500",
    text: "text-warning-600",
  },
  unsure: {
    label: "Not sure",
    help: "We can't give a reliable answer from this photo. Please retake or consult an expert.",
    bar: "bg-soil-400",
    text: "text-soil-800",
  },
};

interface ConfidenceMeterProps {
  /** Calibrated probability from the backend (0–1). Never computed on the client. */
  probability: number;
  band: ConfidenceBand;
  className?: string;
}

/**
 * Shows a calibrated model probability together with a plain-language band.
 * The band (decided server-side from validated thresholds) drives the wording,
 * so a number like "62%" is never shown without context.
 */
export function ConfidenceMeter({ probability, band, className }: ConfidenceMeterProps) {
  const c = bandCopy[band];
  const pct = Math.round(Math.min(Math.max(probability, 0), 1) * 100);
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-baseline justify-between">
        <span className={cn("text-sm font-semibold", c.text)}>{c.label}</span>
        <span className="text-sm tabular-nums text-ink-muted">Model confidence {formatPercent(probability)}</span>
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-forest-50"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={`Model confidence ${pct} percent, ${c.label}`}
      >
        <div className={cn("h-full rounded-full transition-[width] duration-700", c.bar)} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs text-ink-muted">{c.help}</p>
    </div>
  );
}
