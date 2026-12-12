"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle, Camera, CheckCircle2, ImagePlus, Lightbulb, Phone, RefreshCw, ScanSearch, ShieldCheck, Sun, Trash2, X, XCircle, ZoomIn,
} from "lucide-react";
import { AnalysisResult } from "@/components/app/AnalysisResult";
import { Alert, Badge, Button, Card, Select, Skeleton } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { AI_DISCLAIMER, UPLOAD_LIMITS } from "@/lib/constants";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/services/api";
import type { DetectResult } from "@/types";

const TIPS = [
  { icon: Sun, text: "Daylight, but avoid harsh glare on the leaf" },
  { icon: ZoomIn, text: "One affected leaf filling most of the frame" },
  { icon: Camera, text: "Hold steady and tap the screen to focus" },
];

async function readDimensions(file: File): Promise<{ w: number; h: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { w: img.naturalWidth, h: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function DetectPage() {
  const { user } = useAuth();
  const crops = useAsync(() => api.crops());
  const [crop, setCrop] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DetectResult | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // On phones the result appears below the photo: bring it into view when it arrives.
  useEffect(() => {
    if (result || apiError) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [result, apiError]);

  // Preselect the farmer's first crop of interest.
  useEffect(() => {
    if (!crop && crops.data && user?.farmer.farming_interests.length) {
      const first = user.farmer.farming_interests.find((s) => crops.data!.some((c) => c.slug === s));
      if (first) setCrop(first);
    }
  }, [crops.data, user, crop]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const accept = useCallback(async (f: File | undefined) => {
    setResult(null);
    setApiError(null);
    if (!f) return;
    if (!(UPLOAD_LIMITS.acceptedTypes as readonly string[]).includes(f.type)) {
      setFileError("Please choose a JPEG, PNG or WebP photo.");
      return;
    }
    if (f.size > UPLOAD_LIMITS.maxBytes) {
      setFileError(`This photo is ${(f.size / 1048576).toFixed(1)} MB. The limit is ${UPLOAD_LIMITS.maxBytes / 1048576} MB.`);
      return;
    }
    try {
      const { w, h } = await readDimensions(f);
      if (Math.min(w, h) < UPLOAD_LIMITS.minDimension) {
        setFileError(`Photo is too small (${w}×${h}). Use at least ${UPLOAD_LIMITS.minDimension}×${UPLOAD_LIMITS.minDimension} pixels.`);
        return;
      }
    } catch {
      setFileError("We couldn't open this photo. Please try another one.");
      return;
    }
    setFileError(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }, []);

  function clear() {
    setFile(null);
    setPreview(null);
    setResult(null);
    setApiError(null);
    setFileError(null);
    if (galleryRef.current) galleryRef.current.value = "";
    if (cameraRef.current) cameraRef.current.value = "";
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDrag(false);
    accept(e.dataTransfer.files?.[0]);
  }

  async function analyse() {
    if (!file || !crop) return;
    setBusy(true);
    setApiError(null);
    setResult(null);
    try {
      setResult(await api.detect(file, crop));
    } catch (e) {
      setApiError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const selected = crops.data?.find((c) => c.slug === crop);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-forest-950 sm:text-4xl">Detect crop disease</h1>
        <p className="mt-1 text-ink-muted">Upload a clear photo of an affected leaf. We check the photo first, then analyse it.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5 sm:p-6">
          {/* Step 1 — crop */}
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-forest-800 text-xs font-bold text-white">1</span>
            <p className="font-semibold text-forest-950">Choose your crop</p>
          </div>
          <div className="mt-3">
            {crops.loading ? <Skeleton className="h-11" /> : crops.error ? (
              <Alert tone="danger" action={<Button size="sm" variant="outline" onClick={crops.reload}>Retry</Button>}>{crops.error.message}</Alert>
            ) : (
              <Select aria-label="Crop" value={crop} onChange={(e) => { setCrop(e.target.value); setResult(null); }}>
                <option value="" disabled>Select a crop</option>
                {crops.data!.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name_en}{c.name_te ? ` · ${c.name_te}` : ""}{c.name_hi ? ` · ${c.name_hi}` : ""}</option>
                ))}
              </Select>
            )}
            {selected && (
              <p className="mt-2 flex items-center gap-2 text-sm">
                {selected.ai_detection_available
                  ? <Badge tone="success"><CheckCircle2 className="h-3 w-3" />AI detection available</Badge>
                  : <Badge tone="warning">AI detection coming soon</Badge>}
                {!selected.ai_detection_available && <span className="text-ink-muted">You can still check your photo&apos;s quality.</span>}
              </p>
            )}
          </div>

          {/* Step 2 — photo */}
          <div className="mt-7 flex items-center gap-2">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-forest-800 text-xs font-bold text-white">2</span>
            <p className="font-semibold text-forest-950">Add a photo</p>
          </div>

          <input ref={galleryRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1}
            onChange={(e) => accept(e.target.files?.[0])} aria-label="Choose photo from gallery" />
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1}
            onChange={(e) => accept(e.target.files?.[0])} aria-label="Take photo with camera" />

          <AnimatePresence mode="wait">
            {!preview ? (
              <motion.div key="drop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
                className={cn("mt-3 flex flex-col items-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors",
                  drag ? "border-forest-500 bg-forest-50" : "border-forest-200 bg-forest-50/40")}>
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-forest-600 shadow-soft"><ImagePlus className="h-8 w-8" /></span>
                <p className="mt-4 font-semibold text-forest-950">Drag a photo here</p>
                <p className="mt-1 text-sm text-ink-muted">JPEG, PNG or WebP · up to {UPLOAD_LIMITS.maxBytes / 1048576} MB</p>
                <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                  <Button onClick={() => cameraRef.current?.click()} leftIcon={<Camera className="h-4 w-4" />}>Take photo</Button>
                  <Button variant="outline" onClick={() => galleryRef.current?.click()} leftIcon={<ImagePlus className="h-4 w-4" />}>Choose from gallery</Button>
                </div>
              </motion.div>
            ) : (
              <motion.div key="preview" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                className="relative mt-3 overflow-hidden rounded-2xl bg-forest-950">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Selected crop photo" className="mx-auto max-h-[420px] w-full object-contain" />
                {busy && (
                  <div className="absolute inset-0 bg-forest-950/40">
                    <motion.div className="absolute inset-x-0 h-0.5 bg-leaf-300 shadow-[0_0_16px_3px_rgba(182,224,124,0.8)]"
                      animate={{ top: ["5%", "95%", "5%"] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }} />
                  </div>
                )}
                <div className="absolute right-3 top-3 flex gap-2">
                  <button onClick={() => galleryRef.current?.click()} disabled={busy}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/90 px-3 text-sm font-semibold text-forest-900 backdrop-blur hover:bg-white">
                    <RefreshCw className="h-4 w-4" /> Replace
                  </button>
                  <button onClick={clear} disabled={busy} aria-label="Remove photo"
                    className="grid h-9 w-9 place-items-center rounded-full bg-white/90 text-danger-600 backdrop-blur hover:bg-white">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="absolute bottom-3 left-3 rounded-full bg-black/50 px-3 py-1 text-xs text-white backdrop-blur">
                  {file?.name} · {((file?.size ?? 0) / 1048576).toFixed(1)} MB
                </p>
              </motion.div>
            )}
          </AnimatePresence>
          {fileError && <p className="mt-3 flex items-center gap-2 text-sm text-danger-600" role="alert"><XCircle className="h-4 w-4" />{fileError}</p>}

          <Button size="lg" className="mt-6 w-full" onClick={analyse} loading={busy} disabled={!file || !crop}
            leftIcon={<ScanSearch className="h-5 w-5" />}>
            {busy ? "Analysing photo… (up to 30 s)" : "Analyse photo"}
          </Button>
          {!crop && file && <p className="mt-2 text-center text-sm text-ink-muted">Choose your crop to continue.</p>}
        </Card>

        {/* Right column: result or tips */}
        <div ref={resultRef} className="scroll-mt-20 space-y-6">
          <AnimatePresence mode="wait">
            {apiError && (
              <motion.div key="err" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <Alert tone="danger" title="Couldn't analyse the photo">{apiError}</Alert>
              </motion.div>
            )}
            {result && (
              <motion.div key={result.status} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <ResultPanel result={result} onRetake={clear} />
              </motion.div>
            )}
          </AnimatePresence>

          {!result && (
            <Card className="p-6">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-wheat-500" />
                <p className="font-semibold text-forest-950">Tips for a good photo</p>
              </div>
              <ul className="mt-4 space-y-3">
                {TIPS.map(({ icon: I, text }) => (
                  <li key={text} className="flex items-center gap-3 text-sm text-ink">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-700"><I className="h-4 w-4" /></span>{text}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <div className="flex gap-3 rounded-2xl border border-line bg-surface p-4 text-xs leading-relaxed text-ink-muted">
            <ShieldCheck className="h-5 w-5 shrink-0 text-forest-600" />
            <p>{AI_DISCLAIMER}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultPanel({ result, onRetake }: { result: DetectResult; onRetake: () => void }) {
  const q = result.quality;
  if (result.status === "completed" && result.analysis) return <AnalysisResult result={result} onRetake={onRetake} />;
  if (result.status === "rejected") {
    return (
      <Card className="overflow-hidden">
        <div className="flex items-center gap-3 bg-warning-50 px-6 py-4">
          <AlertTriangle className="h-6 w-6 text-warning-600" />
          <div>
            <p className="font-semibold text-forest-950">Please retake this photo</p>
            <p className="text-sm text-ink-muted">{result.message}</p>
          </div>
        </div>
        <ul className="space-y-2.5 p-6">
          {(q.problems.length ? q.problems : [result.analysis?.image_issue || "Photograph one affected leaf, stem or fruit up close."]).map((p) => (
            <li key={p} className="flex gap-3 text-sm"><X className="mt-0.5 h-4 w-4 shrink-0 text-warning-600" />{p}</li>
          ))}
        </ul>
        <div className="px-6 pb-6"><Button className="w-full" variant="outline" onClick={onRetake} leftIcon={<Camera className="h-4 w-4" />}>Take another photo</Button></div>
      </Card>
    );
  }
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 bg-leaf-100/70 px-6 py-4">
        <CheckCircle2 className="h-6 w-6 text-leaf-600" />
        <div>
          <p className="font-semibold text-forest-950">Photo quality looks good</p>
          <p className="text-sm text-ink-muted">{q.width}×{q.height}px · sharp · well lit</p>
        </div>
      </div>
      <div className="space-y-4 p-6">
        {result.status === "model_unavailable" && (
          <>
            <div>
              <Badge tone="warning">AI detection not yet available for {result.crop.name_en}</Badge>
              <p className="mt-3 text-sm leading-relaxed text-ink">{result.message}</p>
            </div>
            <p className="text-sm text-ink-muted">We don&apos;t show a guess when no tested model exists — a wrong answer could cost you money.</p>
            <a href="tel:18001801551"
              className="flex items-center gap-3 rounded-2xl bg-forest-900 p-4 text-white transition-colors hover:bg-forest-800">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-leaf-400 text-forest-950"><Phone className="h-5 w-5" /></span>
              <span>
                <span className="block text-sm font-semibold">Talk to an expert now</span>
                <span className="block text-xs text-forest-200">Kisan Call Centre · 1800-180-1551 · toll-free</span>
              </span>
            </a>
          </>
        )}
        <Button variant="ghost" className="w-full" onClick={onRetake}>Check another photo</Button>
      </div>
    </Card>
  );
}
