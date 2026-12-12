"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, LocateFixed, MapPin, Save, Sprout, UserRound } from "lucide-react";
import { Alert, Button, Card, Input, Select, Skeleton } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { initials, useAuth } from "@/lib/auth";
import { LANGUAGES } from "@/lib/constants";
import { getCurrentPosition } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/services/api";
import type { LanguageCode, Me } from "@/types";

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
  "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry",
];

interface FormState {
  full_name: string; phone: string; village: string; district: string; state: string; pincode: string;
  farm_size_acres: string; preferred_language: LanguageCode; farming_interests: string[];
  latitude: number | null; longitude: number | null;
}

function fromMe(u: Me): FormState {
  const f = u.farmer;
  return {
    full_name: u.full_name ?? "", phone: f.phone ?? "", village: f.village ?? "", district: f.district ?? "",
    state: f.state ?? "", pincode: f.pincode ?? "", farm_size_acres: f.farm_size_acres?.toString() ?? "",
    preferred_language: f.preferred_language, farming_interests: f.farming_interests,
    latitude: f.latitude, longitude: f.longitude,
  };
}

function Section({ icon: Icon, title, desc, children, id }: { icon: typeof UserRound; title: string; desc: string; children: React.ReactNode; id?: string }) {
  return (
    <Card id={id} className="scroll-mt-24 p-5 sm:p-7">
      <div className="mb-6 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-700"><Icon className="h-5 w-5" /></span>
        <div>
          <h2 className="text-lg font-semibold text-forest-950">{title}</h2>
          <p className="text-sm text-ink-muted">{desc}</p>
        </div>
      </div>
      {children}
    </Card>
  );
}

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const crops = useAsync(() => api.crops());
  const [form, setForm] = useState<FormState | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => { if (user && !form) setForm(fromMe(user)); }, [user, form]);

  const dirty = useMemo(() => !!(form && user && JSON.stringify(form) !== JSON.stringify(fromMe(user))), [form, user]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (!form || !user) return <Skeleton className="h-96 rounded-card" />;

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => (f ? { ...f, [k]: v } : f));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: "" }));
  };
  const text = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set(k, e.target.value as never);

  const toggleCrop = (slug: string) =>
    set("farming_interests", form.farming_interests.includes(slug) ? form.farming_interests.filter((s) => s !== slug) : [...form.farming_interests, slug]);

  async function locate() {
    setLocating(true);
    try {
      const p = await getCurrentPosition();
      setForm((f) => (f ? { ...f, ...p } : f));
      toast("Location captured — remember to save");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't get location", "error");
    } finally {
      setLocating(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const f = form!;
    const v: Record<string, string> = {};
    if (f.full_name.trim().length < 2) v.full_name = "Please enter your name.";
    if (f.pincode && !/^[1-9][0-9]{5}$/.test(f.pincode)) v.pincode = "Enter a valid 6-digit pincode.";
    if (f.phone && !/^\+?[0-9 ]{7,16}$/.test(f.phone)) v.phone = "Enter a valid phone number.";
    if (f.farm_size_acres && !(Number(f.farm_size_acres) >= 0)) v.farm_size_acres = "Enter a number of acres.";
    setErrors(v);
    if (Object.values(v).some(Boolean)) return;

    setSaving(true);
    setFormError(null);
    try {
      const updated = await api.updateMe({
        full_name: f.full_name.trim(), phone: f.phone || null, village: f.village || null, district: f.district || null,
        state: f.state || null, pincode: f.pincode || null, preferred_language: f.preferred_language,
        farm_size_acres: f.farm_size_acres ? Number(f.farm_size_acres) : null, farming_interests: f.farming_interests,
        latitude: f.latitude, longitude: f.longitude,
      });
      setUser(updated);
      setForm(fromMe(updated));
      toast("Profile saved");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setFormError(err.message);
      } else setFormError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {/* Header */}
      <Card className="relative overflow-hidden p-6 sm:p-7">
        <div className="absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-leaf-100/70 to-transparent" aria-hidden />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-forest-800 font-display text-2xl font-semibold text-white">{initials(user)}</span>
          <div className="flex-1">
            <h1 className="font-display text-2xl font-semibold text-forest-950 sm:text-3xl">{user.full_name}</h1>
            <p className="text-sm text-ink-muted">{user.email} · {user.role === "farmer" ? "Farmer" : user.role}</p>
          </div>
          <div className="w-full sm:w-56">
            <div className="flex justify-between text-sm"><span className="font-medium">Profile complete</span><span className="font-semibold tabular-nums">{user.profile_completion}%</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-forest-50">
              <div className="h-full rounded-full bg-leaf-500 transition-[width] duration-700" style={{ width: `${user.profile_completion}%` }} />
            </div>
          </div>
        </div>
      </Card>

      {formError && <Alert tone="danger" title="Couldn't save">{formError}</Alert>}

      <Section icon={UserRound} title="Personal details" desc="How we address you. Your email can't be changed here.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Full name" required value={form.full_name} onChange={text("full_name")} error={errors.full_name} autoComplete="name" />
          <Input label="Email" value={user.email ?? ""} disabled />
          <Input label="Phone (optional)" type="tel" inputMode="tel" value={form.phone} onChange={text("phone")} error={errors.phone}
            placeholder="+91 98765 43210" autoComplete="tel" />
        </div>
      </Section>

      <Section id="location" icon={MapPin} title="Farm location" desc="Used for local weather and spraying advice. Never shared.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Village / town" value={form.village} onChange={text("village")} error={errors.village} />
          <Input label="District" value={form.district} onChange={text("district")} error={errors.district} />
          <Select label="State" value={form.state} onChange={text("state")}>
            <option value="">Select state</option>
            {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Input label="Pincode" inputMode="numeric" maxLength={6} value={form.pincode} onChange={text("pincode")} error={errors.pincode} />
        </div>
        <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-forest-50/70 p-4 sm:flex-row sm:items-center">
          <div className="flex-1 text-sm">
            <p className="font-semibold text-forest-950">GPS location for weather</p>
            <p className="text-ink-muted">
              {form.latitude != null && form.longitude != null
                ? `Saved: ${form.latitude.toFixed(4)}, ${form.longitude.toFixed(4)}`
                : "Not set — weather needs your approximate farm location."}
            </p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={locate} loading={locating} leftIcon={<LocateFixed className="h-4 w-4" />}>
              {form.latitude != null ? "Update" : "Use my location"}
            </Button>
            {form.latitude != null && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setForm((f) => (f ? { ...f, latitude: null, longitude: null } : f))}>Remove</Button>
            )}
          </div>
        </div>
      </Section>

      <Section icon={Sprout} title="Farming" desc="Your language and crops personalise the app.">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-forest-950">Preferred language</legend>
          <div className="grid max-w-md grid-cols-3 gap-2">
            {LANGUAGES.map((l) => (
              <label key={l.code} className={cn("relative flex cursor-pointer flex-col items-center rounded-xl border px-2 py-3 transition-all",
                form.preferred_language === l.code ? "border-forest-600 bg-forest-50 ring-2 ring-forest-600/20" : "border-line hover:border-forest-200")}>
                <input type="radio" name="lang" className="sr-only" checked={form.preferred_language === l.code} onChange={() => set("preferred_language", l.code)} />
                <span lang={l.code} className="font-semibold text-forest-950">{l.native}</span>
                <span className="text-xs text-ink-muted">{l.label}</span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-muted">Full Telugu and Hindi screens are coming soon; reports will use this language.</p>
        </fieldset>

        <div className="mt-6 max-w-xs">
          <Input label="Farm size (acres, optional)" type="number" min={0} step="0.1" inputMode="decimal"
            value={form.farm_size_acres} onChange={text("farm_size_acres")} error={errors.farm_size_acres} />
        </div>

        <fieldset className="mt-6">
          <legend className="mb-2 text-sm font-medium text-forest-950">Crops you grow <span className="font-normal text-ink-muted">({form.farming_interests.length} selected)</span></legend>
          {crops.loading ? <Skeleton className="h-24" /> : (
            <div className="flex flex-wrap gap-2">
              {crops.data?.map((c) => {
                const on = form.farming_interests.includes(c.slug);
                return (
                  <button type="button" key={c.slug} onClick={() => toggleCrop(c.slug)} aria-pressed={on}
                    className={cn("inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-all",
                      on ? "border-forest-700 bg-forest-800 text-white" : "border-line bg-surface text-ink hover:border-forest-300")}>
                    {on && <Check className="h-4 w-4" />}{c.name_en}
                  </button>
                );
              })}
            </div>
          )}
        </fieldset>
      </Section>

      {/* Sticky save bar */}
      <div className={cn("sticky bottom-20 z-10 transition-all lg:bottom-4", dirty ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0")}>
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-forest-950 px-5 py-3 text-white shadow-lift">
          <p className="text-sm">You have unsaved changes</p>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" className="text-white hover:bg-white/10" onClick={() => setForm(fromMe(user))}>Discard</Button>
            <Button type="submit" variant="accent" size="sm" loading={saving} leftIcon={<Save className="h-4 w-4" />}>Save changes</Button>
          </div>
        </div>
      </div>
    </form>
  );
}
