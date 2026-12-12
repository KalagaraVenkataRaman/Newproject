"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CloudRain, CloudSun, Droplets, Info, LocateFixed, MapPin, RefreshCw, Thermometer, Wind } from "lucide-react";
import { Button, Card, Skeleton } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { useAuth } from "@/lib/auth";
import { getCurrentPosition } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { api } from "@/services/api";

function dayName(iso: string, i: number) {
  if (i === 0) return "Today";
  return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short" });
}

function SetLocation() {
  const { setUser } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function useMine() {
    setBusy(true);
    setErr(null);
    try {
      const pos = await getCurrentPosition();
      setUser(await api.updateMe(pos));
      toast("Farm location saved");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save your location.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="relative overflow-hidden p-6">
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-wheat-300/40 blur-2xl" aria-hidden />
      <div className="relative">
        <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-wheat-100 text-wheat-500"><CloudSun className="h-6 w-6" /></span>
        <h3 className="text-lg font-semibold text-forest-950">Local weather & spray advice</h3>
        <p className="mt-1 text-sm text-ink-muted">Share your farm location to see the forecast and the best times to spray or irrigate.</p>
        {err && <p className="mt-3 text-sm text-danger-600" role="alert">{err}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={useMine} loading={busy} leftIcon={<LocateFixed className="h-4 w-4" />}>Use my location</Button>
          <Link href="/profile#location" className="inline-flex h-11 items-center px-3 text-sm font-semibold text-forest-700 hover:text-forest-900">Enter manually</Link>
        </div>
      </div>
    </Card>
  );
}

export function WeatherCard() {
  const { user } = useAuth();
  const lat = user?.farmer.latitude;
  const lon = user?.farmer.longitude;
  const hasLoc = lat != null && lon != null;
  const { data: w, error, loading, reload } = useAsync(
    () => (hasLoc ? api.weather(lat!, lon!) : Promise.resolve(null)),
    [lat, lon],
  );

  if (!hasLoc) return <SetLocation />;

  if (loading)
    return (
      <Card className="space-y-4 p-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-12 w-40" />
        <div className="grid grid-cols-5 gap-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
      </Card>
    );

  if (error || !w)
    return (
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <CloudRain className="mt-0.5 h-5 w-5 text-ink-muted" />
          <div>
            <p className="font-semibold text-forest-950">Weather unavailable</p>
            <p className="mt-1 text-sm text-ink-muted">{error?.message ?? "Please try again."}</p>
            <Button size="sm" variant="outline" className="mt-4" onClick={reload} leftIcon={<RefreshCw className="h-4 w-4" />}>Try again</Button>
          </div>
        </div>
      </Card>
    );

  const place = [user?.farmer.village, user?.farmer.district].filter(Boolean).join(", ") || `${w.latitude.toFixed(2)}, ${w.longitude.toFixed(2)}`;

  return (
    <Card className="overflow-hidden">
      <div className="relative bg-gradient-to-br from-forest-800 to-forest-950 p-6 text-white">
        <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-wheat-300/20 blur-2xl" aria-hidden />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-sm text-forest-200"><MapPin className="h-3.5 w-3.5" />{place}</p>
            <p className="mt-2 font-display text-5xl font-semibold tabular-nums">{w.temperature_c != null ? Math.round(w.temperature_c) : "—"}°</p>
            <p className="mt-1 text-forest-100">{w.condition}</p>
          </div>
          <CloudSun className="h-14 w-14 text-wheat-300" aria-hidden />
        </div>
        <dl className="relative mt-5 grid grid-cols-3 gap-2 text-sm">
          {[
            { icon: Droplets, label: "Humidity", v: w.humidity_pct != null ? `${Math.round(w.humidity_pct)}%` : "—" },
            { icon: Wind, label: "Wind", v: w.wind_kmh != null ? `${Math.round(w.wind_kmh)} km/h` : "—" },
            { icon: CloudRain, label: "Rain now", v: w.precipitation_mm != null ? `${w.precipitation_mm} mm` : "—" },
          ].map(({ icon: I, label, v }) => (
            <div key={label} className="rounded-xl bg-white/10 px-3 py-2.5">
              <dt className="flex items-center gap-1 text-xs text-forest-200"><I className="h-3 w-3" />{label}</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="grid grid-cols-5 divide-x divide-line border-b border-line">
        {w.daily.slice(0, 5).map((d, i) => (
          <div key={d.date} className="px-1 py-3 text-center">
            <p className="text-xs font-semibold text-ink-muted">{dayName(d.date, i)}</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-forest-950">
              {d.temp_max_c != null ? Math.round(d.temp_max_c) : "—"}°<span className="font-normal text-ink-muted">/{d.temp_min_c != null ? Math.round(d.temp_min_c) : "—"}°</span>
            </p>
            <p className={cn("mt-1 text-xs tabular-nums", (d.rain_probability ?? 0) >= 60 ? "font-semibold text-info-600" : "text-ink-muted")}>
              {d.rain_probability != null ? `${d.rain_probability}%` : "—"} rain
            </p>
          </div>
        ))}
      </div>

      <ul className="space-y-2 p-4">
        {w.advice.map((a) => (
          <li key={a.title} className={cn("flex gap-3 rounded-xl p-3 text-sm", a.level === "caution" ? "bg-warning-50" : "bg-forest-50/70")}>
            {a.level === "caution" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning-600" /> : <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" />}
            <span><b className="font-semibold text-forest-950">{a.title}.</b> <span className="text-ink-muted">{a.detail}</span></span>
          </li>
        ))}
      </ul>
      <p className="flex items-center gap-1 px-5 pb-4 text-[11px] text-ink-muted"><Thermometer className="h-3 w-3" />Forecast by {w.provider}. Advice is general guidance for timing field work.</p>
    </Card>
  );
}
