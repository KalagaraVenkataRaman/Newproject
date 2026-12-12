"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Clock, Leaf, Search, SearchX } from "lucide-react";
import { Alert, Badge, Button, Card, EmptyState, Input, Skeleton } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { api } from "@/services/api";

export default function CropsPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(() => api.crops());
  const [q, setQ] = useState("");
  const mine = new Set(user?.farmer.farming_interests ?? []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = (data ?? []).filter((c) =>
      !s || [c.name_en, c.name_hi, c.name_te, c.scientific_name, c.slug].some((v) => v?.toLowerCase().includes(s)));
    return list.sort((a, b) => Number(mine.has(b.slug)) - Number(mine.has(a.slug)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, q, user]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-forest-950 sm:text-4xl">Crop library</h1>
          <p className="mt-1 text-ink-muted">Crops covered by AgriSmart AI. Detailed growing guides are being added crop by crop.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <Input aria-label="Search crops" placeholder="Search in any language" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" />
        </div>
      </div>

      {error && <Alert tone="danger" action={<Button size="sm" variant="outline" onClick={reload}>Try again</Button>}>{error.message}</Alert>}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-card" />)}</div>
      ) : filtered.length === 0 && data ? (
        <EmptyState icon={SearchX} title="No crops match your search" description={`Nothing found for “${q}”.`}
          action={<Button size="sm" variant="outline" onClick={() => setQ("")}>Clear search</Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <Card key={c.id} className={cn("group relative overflow-hidden p-5 transition-shadow hover:shadow-lift", mine.has(c.slug) && "ring-2 ring-leaf-300")}>
              <div className="flex items-start justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-50 text-forest-700 transition-colors group-hover:bg-forest-800 group-hover:text-white">
                  <Leaf className="h-6 w-6" />
                </span>
                {mine.has(c.slug) && <Badge tone="success">My crop</Badge>}
              </div>
              <h2 className="mt-4 text-lg font-semibold text-forest-950">{c.name_en}</h2>
              <p className="text-sm text-ink-muted"><span lang="te">{c.name_te}</span> · <span lang="hi">{c.name_hi}</span></p>
              {c.scientific_name && <p className="mt-1 text-xs italic text-ink-muted">{c.scientific_name}</p>}
              <div className="mt-4 border-t border-line pt-3">
                {c.ai_detection_available ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-leaf-600"><CheckCircle2 className="h-4 w-4" />AI detection · model v{c.model_version}</span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm text-ink-muted"><Clock className="h-4 w-4" />AI detection after validation</span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
