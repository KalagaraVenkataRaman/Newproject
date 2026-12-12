"use client";

import Link from "next/link";
import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { GuestOnly, safeNext } from "@/components/auth/GuestOnly";
import { PasswordInput, StrengthMeter } from "@/components/auth/PasswordInput";
import { Alert, Button, Input } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { LANGUAGES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { ApiError } from "@/services/api";
import type { LanguageCode } from "@/types";

function validate(f: { full_name: string; email: string; password: string }) {
  const e: Record<string, string> = {};
  if (f.full_name.trim().length < 2) e.full_name = "Please enter your name.";
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = "Enter a valid email address.";
  if (f.password.length < 8) e.password = "Use at least 8 characters.";
  else if (!/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) e.password = "Use letters and numbers.";
  return e;
}

function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({ full_name: "", email: "", password: "" });
  const [lang, setLang] = useState<LanguageCode>("en");
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: "" }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const v = validate(form);
    setErrors(v);
    if (Object.values(v).some(Boolean)) return;
    setBusy(true);
    try {
      const { requiresConfirmation } = await register({ ...form, email: form.email.trim(), preferred_language: lang });
      router.replace(requiresConfirmation ? "/login?confirm=1" : safeNext(params.get("next")));
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setFormError(err.code === "validation_error" ? null : err.message);
      } else setFormError("Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="font-display text-3xl font-semibold text-forest-950 sm:text-4xl">Create your account</h1>
      <p className="mt-2 text-ink-muted">Free for farmers. Takes less than a minute.</p>

      {formError && <Alert tone="danger" className="mt-6" title="Couldn't create account">{formError}</Alert>}

      <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
        <Input label="Full name" autoComplete="name" required value={form.full_name} onChange={set("full_name")}
          placeholder="e.g. Ravi Kumar" error={errors.full_name} />
        <Input label="Email" type="email" autoComplete="email" inputMode="email" required value={form.email}
          onChange={set("email")} placeholder="you@example.com" error={errors.email} />
        <PasswordInput label="Password" autoComplete="new-password" required value={form.password} onChange={set("password")}
          error={errors.password} hint="At least 8 characters with letters and numbers." />
        <StrengthMeter password={form.password} />

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-forest-950">Preferred language</legend>
          <div className="grid grid-cols-3 gap-2">
            {LANGUAGES.map((l) => (
              <label key={l.code} className={cn(
                "relative flex cursor-pointer flex-col items-center rounded-xl border px-2 py-3 text-center transition-all",
                lang === l.code ? "border-forest-600 bg-forest-50 ring-2 ring-forest-600/20" : "border-line bg-surface hover:border-forest-200",
              )}>
                <input type="radio" name="lang" value={l.code} checked={lang === l.code} onChange={() => setLang(l.code)} className="sr-only" />
                <span lang={l.code} className="text-base font-semibold text-forest-950">{l.native}</span>
                <span className="text-xs text-ink-muted">{l.label}</span>
                {lang === l.code && <Check className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-forest-600" />}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-forest-50/70 p-3.5 text-sm text-ink-muted">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-forest-700" />
          <span>I understand AI results are a first opinion and I will confirm important decisions, like pesticide use, with an agricultural expert.</span>
        </label>

        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!agreed}
          rightIcon={<ArrowRight className="h-5 w-5" />}>
          Create account
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-ink-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-forest-700 hover:text-forest-900">Sign in</Link>
      </p>
    </>
  );
}

export default function RegisterPage() {
  return (
    <GuestOnly>
      <Suspense>
        <RegisterForm />
      </Suspense>
    </GuestOnly>
  );
}
