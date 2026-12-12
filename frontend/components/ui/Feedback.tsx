import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------------- Alert ---------------- */
type AlertTone = "info" | "success" | "warning" | "danger";
const alertStyles: Record<AlertTone, { box: string; icon: LucideIcon; iconColor: string }> = {
  info: { box: "bg-info-50 border-info-600/20", icon: Info, iconColor: "text-info-600" },
  success: { box: "bg-leaf-100 border-leaf-300/60", icon: CheckCircle2, iconColor: "text-leaf-600" },
  warning: { box: "bg-warning-50 border-warning-600/20", icon: AlertTriangle, iconColor: "text-warning-600" },
  danger: { box: "bg-danger-50 border-danger-600/20", icon: XCircle, iconColor: "text-danger-600" },
};

interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function Alert({ tone = "info", title, children, action, className }: AlertProps) {
  const s = alertStyles[tone];
  const Icon = s.icon;
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-xl border p-4 text-sm", s.box, className)}
    >
      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", s.iconColor)} aria-hidden />
      <div className="flex-1 space-y-1">
        {title && <p className="font-semibold text-ink">{title}</p>}
        {children && <div className="text-ink/80">{children}</div>}
        {action && <div className="pt-2">{action}</div>}
      </div>
    </div>
  );
}

/* ---------------- Skeleton ---------------- */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-forest-100/70", className)} aria-hidden />;
}

/* ---------------- Spinner ---------------- */
export function Spinner({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-2 text-sm text-ink-muted", className)}>
      <Loader2 className="h-5 w-5 animate-spin text-forest-600" aria-hidden />
      {label}
    </span>
  );
}

/* ---------------- Empty state ---------------- */
interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center rounded-card border border-dashed border-forest-200 bg-forest-50/40 px-6 py-12 text-center", className)}>
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-surface text-forest-600 shadow-soft">
        <Icon className="h-7 w-7" aria-hidden />
      </span>
      <p className="text-base font-semibold text-forest-950">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
