import {
  ArrowRight, BadgeCheck, Ban, Camera, ClipboardCheck, CloudSun, Languages, Leaf, Mail, MessageCircleQuestion,
  Phone, ScanSearch, ShieldCheck, Sprout, Upload,
} from "lucide-react";
import { Container } from "@/components/layout/Container";
import { HeroVisual } from "@/components/marketing/HeroVisual";
import { Reveal } from "@/components/marketing/Reveal";
import { Badge, ButtonLink } from "@/components/ui";
import { BRAND, INITIAL_CROPS } from "@/lib/constants";

const FEATURES = [
  { icon: ScanSearch, title: "Crop disease identification", body: "Snap a leaf and get the most likely problems, with an honest confidence level — or a request for a better photo.", span: "lg:col-span-2", tone: "dark" },
  { icon: CloudSun, title: "Weather-aware farm advice", body: "Local forecast with practical timing for spraying, irrigation and field work.", span: "", tone: "earth" },
  { icon: ClipboardCheck, title: "Grounded treatment guidance", body: "Integrated pest management first, with cited sources. Never invented product names or doses.", span: "", tone: "light" },
  { icon: Sprout, title: "Soil & fertilizer guidance", body: "General nutrient guidance from your soil details, and when a lab soil test is needed.", span: "", tone: "light" },
  { icon: Languages, title: "Telugu, Hindi & English", body: "Read reports and ask questions in your language, by text or voice.", span: "", tone: "light" },
] as const;

const STEPS = [
  { icon: Camera, title: "Take a clear photo", body: "One affected leaf or fruit, in daylight, filling most of the frame." },
  { icon: Upload, title: "Choose your crop and upload", body: "We check focus, light and size before any analysis." },
  { icon: Leaf, title: "Get clear next steps", body: "Possible issue, what to check in the field, and when to call an expert." },
];

const PROMISES = [
  { icon: BadgeCheck, text: "AI is switched on for a crop only after testing on real field photos" },
  { icon: BadgeCheck, text: "Every confidence score is calibrated and explained in plain words" },
  { icon: Ban, text: "No random or made-up results — ever" },
  { icon: Ban, text: "No pesticide doses invented by AI — always follow the product label" },
];

const FAQ = [
  { q: "Is AgriSmart AI free for farmers?", a: "Yes. Creating an account, checking photos and reading crop guidance is free." },
  { q: "Can the AI replace an agricultural officer?", a: "No. It gives a first opinion to help you act faster. For important decisions — especially spraying — confirm with your agricultural officer, KVK, or the Kisan Call Centre (1800-180-1551)." },
  { q: "Which crops are supported?", a: "We are building for 15 crops common across India. AI detection is enabled crop by crop, only after the model is tested on real field photos. Until then you still get crop guidance and weather advice." },
  { q: "What makes a good photo?", a: "Daylight without harsh glare, one affected leaf filling most of the frame, and the phone held steady. The app tells you if a photo is too blurry, dark or small." },
  { q: "Who can see my photos and reports?", a: "Only you. Reports are private to your account and protected by row-level security in the database. You can delete them at any time." },
  { q: "Does it work on a basic smartphone?", a: "Yes. The app is a lightweight website — no install needed — and is designed for small screens and slow connections." },
];

export default function HomePage() {
  return (
    <>
      {/* ---------------- HERO ---------------- */}
      <section className="relative overflow-hidden bg-forest-950 text-white">
        <svg className="absolute inset-0 h-full w-full opacity-[0.09]" aria-hidden preserveAspectRatio="none" viewBox="0 0 800 500">
          {Array.from({ length: 18 }).map((_, i) => (
            <path key={i} d={`M${-300 + i * 70} 500 Q ${150 + i * 45} 240 ${380 + i * 55} 0`} stroke="#97cf4f" strokeWidth="1.2" fill="none" />
          ))}
        </svg>
        <div className="absolute -left-40 top-1/3 h-96 w-96 rounded-full bg-forest-600/30 blur-3xl" aria-hidden />
        <Container className="relative grid items-center gap-14 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1.1fr_1fr] lg:pb-28">
          <div>
            <Badge tone="success" className="mb-6 bg-white/10 px-3 py-1 text-leaf-300 ring-white/15">
              <Sprout className="h-3.5 w-3.5" /> Built for Indian farmers
            </Badge>
            <h1 className="font-display text-[2.6rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-[4.2rem]">
              Your Smart <span className="text-leaf-400">Farming</span> Partner.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-forest-200">
              Spot crop problems from a photo, plan field work around the weather, and get clear next steps —
              in English, <span lang="hi">हिन्दी</span> or <span lang="te">తెలుగు</span>.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/detect" variant="accent" size="lg" leftIcon={<Upload className="h-5 w-5" />}>
                Upload crop image
              </ButtonLink>
              <ButtonLink href="/#features" variant="outline" size="lg" rightIcon={<ArrowRight className="h-5 w-5" />}
                className="border-white/20 bg-white/5 text-white hover:border-white/40 hover:bg-white/10">
                Explore farming solutions
              </ButtonLink>
            </div>
            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-8">
              {[["15", "crops covered"], ["3", "languages"], ["0", "made-up results"]].map(([n, l]) => (
                <div key={l}>
                  <dt className="sr-only">{l}</dt>
                  <dd className="font-display text-3xl font-semibold text-white">{n}</dd>
                  <dd className="mt-1 text-sm text-forest-300">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
          <HeroVisual />
        </Container>
        {/* curved edge */}
        <svg className="absolute -bottom-px left-0 w-full text-canvas" viewBox="0 0 1440 48" preserveAspectRatio="none" aria-hidden>
          <path d="M0 48h1440V0C1140 32 840 48 720 48S300 32 0 0Z" fill="currentColor" />
        </svg>
      </section>

      {/* ---------------- FEATURES (bento) ---------------- */}
      <section id="features" className="scroll-mt-20 py-20 sm:py-28" aria-labelledby="features-title">
        <Container>
          <Reveal className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-widest text-leaf-600">Farming solutions</p>
            <h2 id="features-title" className="mt-3 font-display text-3xl font-semibold text-forest-950 sm:text-5xl">
              Everything you need to protect your harvest
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body, span, tone }, i) => (
              <Reveal key={title} delay={i * 0.05} className={span}>
                <div className={
                  "group relative h-full overflow-hidden rounded-3xl p-7 transition-transform duration-300 hover:-translate-y-1 " +
                  (tone === "dark" ? "bg-forest-900 text-white" : tone === "earth" ? "bg-soil-100 text-soil-800" : "border border-line bg-surface shadow-soft")
                }>
                  {tone === "dark" && <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-leaf-500/25 blur-2xl" aria-hidden />}
                  <span className={
                    "relative mb-6 grid h-12 w-12 place-items-center rounded-2xl " +
                    (tone === "dark" ? "bg-leaf-400 text-forest-950" : tone === "earth" ? "bg-white text-soil-600" : "bg-forest-50 text-forest-700")
                  }>
                    <Icon className="h-6 w-6" aria-hidden />
                  </span>
                  <h3 className={"relative text-xl font-semibold " + (tone === "light" ? "text-forest-950" : "")}>{title}</h3>
                  <p className={"relative mt-2 max-w-md leading-relaxed " + (tone === "dark" ? "text-forest-200" : tone === "earth" ? "text-soil-800/80" : "text-ink-muted")}>{body}</p>
                </div>
              </Reveal>
            ))}
            <Reveal delay={0.25} className="sm:col-span-2 lg:col-span-3">
              <div className="flex h-full flex-col gap-6 rounded-3xl bg-leaf-400 p-7 text-forest-950 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-forest-950 text-leaf-400">
                    <MessageCircleQuestion className="h-6 w-6" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-xl font-semibold">Unsure? Ask a person.</h3>
                    <p className="mt-1 max-w-xl leading-relaxed text-forest-900/80">When the AI isn't confident, we point you to a real expert instead of guessing.</p>
                  </div>
                </div>
                <a href="tel:18001801551" className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-forest-950 px-5 font-semibold text-white transition-colors hover:bg-forest-800">
                  <Phone className="h-4 w-4" /> Kisan Call Centre 1800-180-1551
                </a>
              </div>
            </Reveal>
          </div>
        </Container>
      </section>

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section id="how-it-works" className="scroll-mt-20 bg-soil-50 py-20 sm:py-28" aria-labelledby="how-title">
        <Container>
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-widest text-soil-600">How it works</p>
            <h2 id="how-title" className="mt-3 font-display text-3xl font-semibold text-forest-950 sm:text-5xl">Three steps, under a minute</h2>
          </Reveal>
          <div role="list" className="relative mt-14 grid gap-6 md:grid-cols-3">
            <div className="absolute left-[16%] right-[16%] top-10 hidden h-px border-t-2 border-dashed border-soil-200 md:block" aria-hidden />
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <Reveal key={title} delay={i * 0.08}>
                <div role="listitem" className="relative flex flex-col items-center text-center">
                  <span className="relative grid h-20 w-20 place-items-center rounded-3xl bg-white shadow-lift">
                    <Icon className="h-8 w-8 text-forest-700" aria-hidden />
                    <span className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full bg-forest-900 text-sm font-bold text-white">{i + 1}</span>
                  </span>
                  <h3 className="mt-6 text-lg font-semibold text-forest-950">{title}</h3>
                  <p className="mt-2 max-w-xs leading-relaxed text-ink-muted">{body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* ---------------- HONEST AI ---------------- */}
      <section className="py-20 sm:py-28" aria-labelledby="honest-title">
        <Container className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <p className="text-sm font-bold uppercase tracking-widest text-leaf-600">Trustworthy by design</p>
            <h2 id="honest-title" className="mt-3 font-display text-3xl font-semibold text-forest-950 sm:text-5xl">
              AI that tells you when it isn't sure
            </h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-muted">
              A wrong answer can cost a season. So AgriSmart AI is built to be careful: it rejects bad photos,
              explains its confidence, and sends you to an expert when the answer isn't clear.
            </p>
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="grid gap-3">
              {PROMISES.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-4 rounded-2xl border border-line bg-surface p-5 shadow-soft">
                  <span className={"grid h-10 w-10 shrink-0 place-items-center rounded-xl " + (Icon === Ban ? "bg-soil-100 text-soil-600" : "bg-leaf-100 text-leaf-600")}>
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="pt-2 font-medium text-forest-950">{text}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </Container>
      </section>

      {/* ---------------- CROPS ---------------- */}
      <section id="crops" className="scroll-mt-20 bg-forest-50/60 py-20 sm:py-28" aria-labelledby="crops-title">
        <Container>
          <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-widest text-leaf-600">Supported crops</p>
              <h2 id="crops-title" className="mt-3 font-display text-3xl font-semibold text-forest-950 sm:text-5xl">15 crops, in your language</h2>
            </div>
            <p className="flex max-w-sm items-start gap-2 text-sm text-ink-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" aria-hidden />
              AI detection turns on per crop after validation. Your dashboard shows which crops are ready.
            </p>
          </Reveal>
          <div role="list" className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {INITIAL_CROPS.map((c, i) => (
              <Reveal key={c.slug} delay={(i % 5) * 0.04}>
                <div role="listitem" className="group h-full rounded-2xl border border-line bg-surface p-4 transition-all hover:-translate-y-0.5 hover:border-forest-200 hover:shadow-soft">
                  <span className="mb-3 grid h-9 w-9 place-items-center rounded-xl bg-forest-50 text-forest-600 transition-colors group-hover:bg-forest-700 group-hover:text-white">
                    <Leaf className="h-4 w-4" aria-hidden />
                  </span>
                  <p className="font-semibold text-forest-950">{c.name_en}</p>
                  <p className="mt-0.5 text-sm text-ink-muted"><span lang="te">{c.name_te}</span> · <span lang="hi">{c.name_hi}</span></p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* ---------------- FAQ ---------------- */}
      <section id="faq" className="scroll-mt-20 py-20 sm:py-28" aria-labelledby="faq-title">
        <Container className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <Reveal>
            <p className="text-sm font-bold uppercase tracking-widest text-leaf-600">FAQ</p>
            <h2 id="faq-title" className="mt-3 font-display text-3xl font-semibold text-forest-950 sm:text-5xl">Questions farmers ask</h2>
          </Reveal>
          <div className="divide-y divide-line rounded-3xl border border-line bg-surface shadow-soft">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left font-semibold text-forest-950">
                  {q}
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-forest-50 text-forest-700 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-ink-muted">{a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>

      {/* ---------------- CTA + CONTACT ---------------- */}
      <section id="contact" className="scroll-mt-20 pb-24" aria-labelledby="cta-title">
        <Container>
          <div className="relative overflow-hidden rounded-[2rem] bg-forest-900 px-6 py-14 text-white sm:px-14">
            <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-leaf-500/25 blur-3xl" aria-hidden />
            <div className="relative grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <h2 id="cta-title" className="font-display text-3xl font-semibold sm:text-5xl">{BRAND.tagline}</h2>
                <p className="mt-4 max-w-lg text-lg text-forest-200">Create your free account in under a minute.</p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <ButtonLink href="/register" variant="accent" size="lg" rightIcon={<ArrowRight className="h-5 w-5" />}>Get started free</ButtonLink>
                  <ButtonLink href="/login" variant="outline" size="lg" className="border-white/20 bg-transparent text-white hover:bg-white/10">I have an account</ButtonLink>
                </div>
              </div>
              <div className="space-y-3 rounded-2xl bg-white/5 p-6 ring-1 ring-white/10">
                <p className="font-semibold">Contact</p>
                <a href="mailto:support@agrismart.example" className="flex items-center gap-3 text-forest-200 hover:text-white">
                  <Mail className="h-5 w-5 text-leaf-400" /> support@agrismart.example
                </a>
                <a href="tel:18001801551" className="flex items-center gap-3 text-forest-200 hover:text-white">
                  <Phone className="h-5 w-5 text-leaf-400" /> Kisan Call Centre: 1800-180-1551
                </a>
                <p className="text-xs text-forest-400">Replace the support email with your own before launch.</p>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
