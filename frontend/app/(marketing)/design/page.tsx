import type { Metadata } from "next";
import { History, Upload } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { Container } from "@/components/layout/Container";
import {
  Alert, Badge, Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle,
  ConfidenceMeter, EmptyState, Input, Select, Skeleton, Spinner, Textarea,
} from "@/components/ui";
import { INITIAL_CROPS } from "@/lib/constants";
import { DemoInteractive } from "./DemoInteractive";

export const metadata: Metadata = { title: "Design system" };

const SWATCHES = [
  { group: "Forest (primary)", tokens: ["forest-50", "forest-100", "forest-300", "forest-500", "forest-700", "forest-900", "forest-950"] },
  { group: "Leaf (accent)", tokens: ["leaf-100", "leaf-300", "leaf-400", "leaf-500", "leaf-600"] },
  { group: "Soil & wheat (earth)", tokens: ["soil-50", "soil-100", "soil-200", "soil-400", "soil-600", "soil-800", "wheat-300", "wheat-500"] },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-5 border-t border-line pt-10">
      <h2 className="text-xs font-bold uppercase tracking-widest text-forest-600">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignPage() {
  return (
    <Container className="space-y-12 py-14">
      <header>
        <h1 className="font-display text-4xl font-semibold text-forest-950">Design system</h1>
        <p className="mt-2 max-w-2xl text-ink-muted">
          The building blocks every AgriSmart AI screen uses. All examples on this page use placeholder content for
          illustration — none of it is real diagnosis data.
        </p>
      </header>

      <Section title="Brand">
        <div className="flex flex-wrap items-center gap-6">
          <Card className="p-6"><Logo showTagline /></Card>
          <div className="rounded-card bg-forest-900 p-6"><Logo tone="light" showTagline /></div>
          <LogoMark className="h-16 w-16" />
          <LogoMark tone="light" className="h-16 w-16 rounded-2xl bg-forest-900 p-2" />
        </div>
      </Section>

      <Section title="Colour">
        <div className="space-y-5">
          {SWATCHES.map((s) => (
            <div key={s.group}>
              <p className="mb-2 text-sm font-medium">{s.group}</p>
              <div className="flex flex-wrap gap-2">
                {s.tokens.map((t) => (
                  <div key={t} className="w-24">
                    <div className="h-14 rounded-lg ring-1 ring-black/5" style={{ background: `var(--color-${t})` }} />
                    <p className="mt-1 font-mono text-[11px] text-ink-muted">{t}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography">
        <div className="space-y-3">
          <p className="font-display text-5xl font-semibold text-forest-950">Healthy crops</p>
          <p className="font-display text-3xl font-semibold text-forest-950">Section heading</p>
          <p className="text-lg font-semibold">Card title — Plus Jakarta Sans</p>
          <p className="max-w-prose leading-relaxed text-ink-muted">
            Body text is 15–16px with relaxed line height so it stays readable on small screens outdoors.
          </p>
          <p lang="te" className="text-lg">తెలుగు: మీ పంట ఆరోగ్యంగా ఉంది</p>
          <p lang="hi" className="text-lg">हिन्दी: आपकी फसल स्वस्थ है</p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="accent">Accent</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Delete report</Button>
          <Button loading>Analysing</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md" leftIcon={<Upload className="h-4 w-4" />}>Upload photo</Button>
          <Button size="lg">Large</Button>
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-2">
          <Badge>Neutral</Badge>
          <Badge tone="success">Healthy</Badge>
          <Badge tone="warning">Needs attention</Badge>
          <Badge tone="danger">Rejected photo</Badge>
          <Badge tone="info">Processing</Badge>
          <Badge tone="earth">Kharif</Badge>
        </div>
      </Section>

      <Section title="Form controls">
        <div className="grid max-w-2xl gap-5 sm:grid-cols-2">
          <Input label="Full name" placeholder="e.g. Ravi Kumar" required />
          <Select label="Crop" defaultValue="">
            <option value="" disabled>Select a crop</option>
            {INITIAL_CROPS.map((c) => <option key={c.slug} value={c.slug}>{c.name_en}</option>)}
          </Select>
          <Input label="Soil pH" type="number" step="0.1" hint="From your soil health card, if you have one." />
          <Input label="Pincode" defaultValue="12" error="Enter a 6-digit pincode." />
          <div className="sm:col-span-2">
            <Textarea label="Describe what you see" placeholder="Brown spots on lower leaves since last week…" />
          </div>
        </div>
      </Section>

      <Section title="Cards">
        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Example result card</CardTitle>
              <CardDescription>Placeholder values — shows how a calibrated result will be presented.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <ConfidenceMeter probability={0.86} band="likely" />
              <ConfidenceMeter probability={0.54} band="possible" />
              <ConfidenceMeter probability={0.31} band="unsure" />
            </CardContent>
            <CardFooter>
              <Button size="sm" variant="outline">Ask an expert</Button>
            </CardFooter>
          </Card>
          <div className="space-y-5">
            <EmptyState
              icon={History}
              title="No reports yet"
              description="Your crop photo analyses will appear here."
              action={<Button size="sm">Analyse a crop</Button>}
            />
            <Card className="space-y-3 p-6">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Spinner label="Loading reports" />
            </Card>
          </div>
        </div>
      </Section>

      <Section title="Alerts">
        <div className="grid gap-3 md:grid-cols-2">
          <Alert tone="info" title="Tip">Photograph one leaf in daylight, filling most of the frame.</Alert>
          <Alert tone="success" title="Report saved">You can find it in your history.</Alert>
          <Alert tone="warning" title="Photo is blurry">Hold the phone steady and try again.</Alert>
          <Alert tone="danger" title="Upload failed">Check your internet connection and retry.</Alert>
        </div>
      </Section>

      <Section title="Motion">
        <DemoInteractive />
      </Section>
    </Container>
  );
}
