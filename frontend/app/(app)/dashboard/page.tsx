"use client";

import Link from "next/link";
import { useEffect } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight, BarChart3, Bell, CalendarDays, ChevronRight, ClipboardList, FileClock, Leaf, RefreshCw, ScanSearch, Sprout, UserRoundCog,
} from "lucide-react";
import { StatusChart } from "@/components/app/HealthChart";
import { NOTIFICATIONS_CHANGED, timeAgo } from "@/components/app/NotificationsMenu";
import { WeatherCard } from "@/components/app/WeatherCard";
import { Alert, Badge, Button, ButtonLink, Card, CardContent, CardHeader, CardTitle, EmptyState, Skeleton } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { firstName, useAuth } from "@/lib/auth";
import { seasonFor } from "@/lib/seasons";
import { formatDate } from "@/lib/utils";
import { api } from "@/services/api";
import type { ReportStatus } from "@/types";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const STATUS_BADGE: Record<ReportStatus, { tone: "success" | "warning" | "danger" | "info" | "earth"; label: string }> = {
  completed: { tone: "success", label: "Diagnosed" },
  uncertain: { tone: "warning", label: "Uncertain" },
  rejected: { tone: "earth", label: "Photo rejected" },
  failed: { tone: "danger", label: "Failed" },
  processing: { tone: "info", label: "Processing" },
};

function Stat({ icon: Icon, label, value, sub, delay }: { icon: typeof Leaf; label: string; value: string | number; sub: string; delay: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.3 }}>
      <Card className="h-full p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-ink-muted">{label}</p>
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-50 text-forest-700"><Icon className="h-[18px] w-[18px]" /></span>
        </div>
        <p className="mt-3 font-display text-3xl font-semibold tabular-nums text-forest-950">{value}</p>
        <p className="mt-1 text-xs text-ink-muted">{sub}</p>
      </Card>
    </motion.div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: d, error, loading, reload } = useAsync(() => api.dashboard());
  const season = seasonFor();

  useEffect(() => {
    window.addEventListener(NOTIFICATIONS_CHANGED, reload);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, reload);
  }, [reload]);

  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-medium text-ink-muted"><CalendarDays className="h-4 w-4" />{today}</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-forest-950 sm:text-4xl">{greeting()}, {firstName(user)}</h1>
        </div>
        <ButtonLink href="/detect" size="lg" leftIcon={<ScanSearch className="h-5 w-5" />}>Analyse a crop</ButtonLink>
      </div>

      {user && user.profile_completion < 100 && (
        <Card className="flex flex-col gap-4 border-leaf-300/60 bg-leaf-100/50 p-5 sm:flex-row sm:items-center">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-leaf-600 shadow-soft"><UserRoundCog className="h-5 w-5" /></span>
          <div className="flex-1">
            <p className="font-semibold text-forest-950">Your profile is {user.profile_completion}% complete</p>
            <p className="text-sm text-ink-muted">Add your location and crops to get local weather and relevant guidance.</p>
            <div className="mt-2 h-1.5 max-w-xs overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-leaf-500 transition-[width] duration-700" style={{ width: `${user.profile_completion}%` }} />
            </div>
          </div>
          <ButtonLink href="/profile" variant="outline" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>Complete profile</ButtonLink>
        </Card>
      )}

      {error && (
        <Alert tone="danger" title="Couldn't load your dashboard"
          action={<Button size="sm" variant="outline" onClick={reload} leftIcon={<RefreshCw className="h-4 w-4" />}>Try again</Button>}>
          {error.message}
        </Alert>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {loading || !d ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[126px] rounded-card" />)
        ) : (
          <>
            <Stat icon={ClipboardList} label="Total reports" value={d.total_reports} sub="All crop analyses" delay={0} />
            <Stat icon={FileClock} label="This month" value={d.reports_this_month} sub="Analyses since the 1st" delay={0.05} />
            <Stat icon={Sprout} label="AI-ready crops" value={`${d.ai_supported_crops}/${d.total_crops}`} sub="Validated models live" delay={0.1} />
            <Stat icon={Bell} label="Unread alerts" value={d.unread_notifications} sub="In your notifications" delay={0.15} />
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-6">
          {/* Crop health overview */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Crop health overview</CardTitle>
                <p className="text-sm text-ink-muted">Results of your analyses</p>
              </div>
              <BarChart3 className="h-5 w-5 text-ink-muted" />
            </CardHeader>
            <CardContent>
              {loading || !d ? <Skeleton className="h-56" /> : d.total_reports === 0 ? (
                <EmptyState icon={BarChart3} title="No analyses yet"
                  description="Your crop health overview will appear here after your first photo analysis."
                  action={<ButtonLink href="/detect" size="sm" leftIcon={<ScanSearch className="h-4 w-4" />}>Analyse a crop</ButtonLink>} />
              ) : (
                <>
                  <StatusChart data={d.by_status} />
                  {d.by_crop.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {d.by_crop.map((c) => <Badge key={c.key} tone="neutral">{c.label} · {c.count}</Badge>)}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* Recent analyses */}
          <Card>
            <CardHeader><CardTitle>Recent analyses</CardTitle></CardHeader>
            <CardContent>
              {loading || !d ? (
                <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
              ) : d.recent_reports.length === 0 ? (
                <p className="rounded-xl bg-forest-50/60 p-4 text-sm text-ink-muted">Reports you create will be listed here, newest first.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {d.recent_reports.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 py-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-50 text-forest-700"><Leaf className="h-5 w-5" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-forest-950">{r.crop_name ?? "Unknown crop"}</p>
                        <p className="text-xs text-ink-muted">{formatDate(r.created_at)}</p>
                      </div>
                      <Badge tone={STATUS_BADGE[r.status].tone}>{STATUS_BADGE[r.status].label}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <WeatherCard />

          {/* Seasonal tips */}
          <Card className="overflow-hidden">
            <div className="bg-soil-100 px-6 py-4">
              <p className="text-xs font-bold uppercase tracking-widest text-soil-600">{season.period}</p>
              <p className="mt-0.5 text-lg font-semibold text-soil-800">{season.season}</p>
            </div>
            <ul className="space-y-3 p-6">
              {season.tips.map((t) => (
                <li key={t} className="flex gap-3 text-sm leading-relaxed text-ink">
                  <Sprout className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" />{t}
                </li>
              ))}
            </ul>
            <p className="px-6 pb-4 text-[11px] text-ink-muted">General seasonal guidance. Local conditions vary — check with your KVK.</p>
          </Card>

          {/* Notifications */}
          <Card>
            <CardHeader><CardTitle>Notifications</CardTitle></CardHeader>
            <CardContent>
              {loading || !d ? <Skeleton className="h-20" /> : d.notifications.length === 0 ? (
                <p className="text-sm text-ink-muted">You&apos;re all caught up.</p>
              ) : (
                <ul className="space-y-1">
                  {d.notifications.map((n) => (
                    <li key={n.id}>
                      <Link href={n.link ?? "#"}
                        onClick={() => !n.read_at && api.markRead(n.id).then(() => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))).catch(() => {})}
                        className="-mx-2 flex items-start gap-3 rounded-xl p-2 hover:bg-forest-50">
                        <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.read_at ? "bg-forest-100" : "bg-leaf-500"}`} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-forest-950">{n.title}</span>
                          {n.body && <span className="block text-sm text-ink-muted">{n.body}</span>}
                          <span className="text-xs text-ink-muted/80">{timeAgo(n.created_at)}</span>
                        </span>
                        <ChevronRight className="mt-1 h-4 w-4 text-ink-muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
