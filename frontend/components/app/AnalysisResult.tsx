"use client";

import type { ReactNode } from "react";
import {
  AlertTriangle, Beaker, ClipboardCheck, Eye, FlaskConical, Leaf, Phone, ShieldCheck, Sparkles, Sprout, Stethoscope,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { ConfidenceBand, DetectResult, Likelihood } from "@/types";

const OVERALL: Record<ConfidenceBand, { label: string; help: string; box: string; dot: string }> = {
  likely: {
    label: "Likely",
    help: "The signs in the photo are fairly clear. Still confirm in the field before spending money.",
    box: "bg-forest-50 text-forest-800 ring-forest-200",
    dot: "bg-forest-600",
  },
  possible: {
    label: "Possible",
    help: "More than one problem fits these signs. Do the field checks below, or ask an expert.",
    box: "bg-warning-50 text-warning-600 ring-warning-600/20",
    dot: "bg-wheat-500",
  },
  unsure: {
    label: "Not sure",
    help: "The photo doesn't show enough. Take a closer photo of one affected leaf, or ask an expert.",
    box: "bg-soil-100 text-soil-800 ring-soil-200",
    dot: "bg-soil-400",
  },
};

const LIKELIHOOD: Record<Likelihood, { label: string; tone: "success" | "warning" | "neutral" }> = {
  likely: { label: "Likely", tone: "success" },
  possible: { label: "Possible", tone: "warning" },
  unlikely: { label: "Less likely", tone: "neutral" },
};

function Section({ icon: Icon, title, children, tone = "default" }: { icon: typeof Leaf; title: string; children: ReactNode; tone?: "default" | "warning" }) {
  return (
    <section className={cn("rounded-2xl p-4", tone === "warning" ? "bg-warning-50" : "bg-forest-50/60")}>
      <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-forest-950">
        <Icon className={cn("h-4 w-4", tone === "warning" ? "text-warning-600" : "text-forest-600")} /> {title}
      </h3>
      {children}
    </section>
  );
}

function Bullets({ items, icon: Icon = Sprout }: { items: string[]; icon?: typeof Leaf }) {
  return (
    <ul className="space-y-2">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5 text-sm leading-relaxed text-ink">
          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" aria-hidden />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function AnalysisResult({ result, onRetake }: { result: DetectResult; onRetake: () => void }) {
  const a = result.analysis!;
  const o = OVERALL[a.overall_confidence];
  const top = a.possible_conditions[0];
  const healthy = top && /healthy/i.test(top.name_en);

  return (
    <Card className="overflow-hidden">
      {/* Header */}
      <div className="relative bg-gradient-to-br from-forest-800 to-forest-950 p-5 text-white">
        <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-leaf-500/20 blur-2xl" aria-hidden />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-white/10 text-leaf-300 ring-white/15"><Sparkles className="h-3 w-3" />AI analysis · experimental</Badge>
            <Badge className="bg-white/10 text-forest-100 ring-white/15">{result.crop.name_en}</Badge>
          </div>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-forest-300">{healthy ? "Result" : "Possible problem"}</p>
          <h2 className="mt-1 font-display text-2xl font-semibold leading-tight">{top ? top.name : "No clear problem found"}</h2>
          {top && top.name !== top.name_en && <p className="mt-0.5 text-sm text-forest-200">{top.name_en}</p>}
          <div className={cn("mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ring-1", o.box)}>
            <span className={cn("h-2 w-2 rounded-full", o.dot)} /> Confidence: {o.label}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-forest-200">{o.help}</p>
        </div>
      </div>

      <div className="space-y-3 p-4 sm:p-5">
        {!a.crop_matches && (
          <div className="flex gap-3 rounded-2xl bg-warning-50 p-4 text-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning-600" />
            <p><b>Check the crop:</b> this may not be {result.crop.name_en}{a.detected_crop ? ` — it looks like ${a.detected_crop}` : ""}. Choose the right crop and try again for a better result.</p>
          </div>
        )}

        {a.summary && <p className="text-[15px] leading-relaxed text-ink">{a.summary}</p>}

        {a.possible_conditions.length > 0 && (
          <Section icon={Stethoscope} title="Possible causes">
            <ul className="space-y-3">
              {a.possible_conditions.map((c) => (
                <li key={c.name_en} className="rounded-xl bg-surface p-3 shadow-soft">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-forest-950">{c.name}</p>
                      {c.name !== c.name_en && <p className="text-xs text-ink-muted">{c.name_en}</p>}
                    </div>
                    <Badge tone={LIKELIHOOD[c.likelihood].tone}>{LIKELIHOOD[c.likelihood].label}</Badge>
                  </div>
                  {c.reasoning && <p className="mt-1.5 text-sm text-ink-muted">{c.reasoning}</p>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {a.visible_symptoms.length > 0 && (
          <Section icon={Eye} title="What we see in the photo"><Bullets items={a.visible_symptoms} icon={Leaf} /></Section>
        )}
        {a.recommended_checks.length > 0 && (
          <Section icon={ClipboardCheck} title="Check in your field to confirm"><Bullets items={a.recommended_checks} icon={ClipboardCheck} /></Section>
        )}
        {a.management.length > 0 && (
          <Section icon={Sprout} title="What to do now"><Bullets items={a.management} /></Section>
        )}
        <Section icon={FlaskConical} title="About spraying" tone="warning">
          <p className="text-sm leading-relaxed text-ink">{a.chemical_note}</p>
        </Section>
        {a.prevention.length > 0 && (
          <Section icon={ShieldCheck} title="Prevent it next time"><Bullets items={a.prevention} icon={ShieldCheck} /></Section>
        )}

        {a.when_to_get_expert && (
          <p className="flex gap-2 px-1 text-sm text-ink-muted"><Beaker className="mt-0.5 h-4 w-4 shrink-0" /> <span><b className="text-ink">When to call an expert:</b> {a.when_to_get_expert}</span></p>
        )}

        <a href="tel:18001801551" className="flex items-center gap-3 rounded-2xl bg-forest-900 p-4 text-white transition-colors hover:bg-forest-800">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-leaf-400 text-forest-950"><Phone className="h-5 w-5" /></span>
          <span>
            <span className="block text-sm font-semibold">Confirm with an expert</span>
            <span className="block text-xs text-forest-200">Kisan Call Centre · 1800-180-1551 · toll-free</span>
          </span>
        </a>

        <p className="px-1 text-[11px] leading-relaxed text-ink-muted">
          Analysed by {a.engine}. This is a first opinion from a general AI model, not a tested AgriSmart model, and it can be wrong.
          Your photo was sent to Google for analysis and is not stored by AgriSmart.
        </p>
        <Button variant="outline" className="w-full" onClick={onRetake}>Check another photo</Button>
      </div>
    </Card>
  );
}
