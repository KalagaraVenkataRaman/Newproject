import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "earth";

const tones: Record<Tone, string> = {
  neutral: "bg-forest-50 text-forest-800 ring-forest-100",
  success: "bg-leaf-100 text-leaf-600 ring-leaf-300/50",
  warning: "bg-warning-50 text-warning-600 ring-warning-600/20",
  danger: "bg-danger-50 text-danger-600 ring-danger-600/20",
  info: "bg-info-50 text-info-600 ring-info-600/20",
  earth: "bg-soil-100 text-soil-800 ring-soil-200",
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
