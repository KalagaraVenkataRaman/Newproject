"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Alert, Button, Input } from "@/components/ui";
import { api, ApiError } from "@/services/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState<"local" | "supabase" | null>(null);

  useEffect(() => {
    api.health().then((h) => setProvider(h.auth_provider)).catch(() => setProvider(null));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link href="/login" className="mb-8 inline-flex items-center gap-1.5 text-sm font-semibold text-forest-700 hover:text-forest-900">
        <ArrowLeft className="h-4 w-4" /> Back to sign in
      </Link>
      {sent ? (
        <div>
          <span className="mb-6 grid h-14 w-14 place-items-center rounded-2xl bg-leaf-100 text-leaf-600"><MailCheck className="h-7 w-7" /></span>
          <h1 className="font-display text-3xl font-semibold text-forest-950">Check your email</h1>
          <p className="mt-3 text-ink-muted">If an account exists for <b className="text-ink">{email}</b>, we&apos;ve sent a link to reset your password. It expires in 30 minutes.</p>
          {provider === "local" && (
            <Alert tone="info" title="Running in local development mode" className="mt-6">
              No email service is connected, so the reset link is printed in the backend terminal.
            </Alert>
          )}
        </div>
      ) : (
        <>
          <h1 className="font-display text-3xl font-semibold text-forest-950 sm:text-4xl">Reset your password</h1>
          <p className="mt-2 text-ink-muted">Enter your account email and we&apos;ll send you a reset link.</p>
          {error && <Alert tone="danger" className="mt-6">{error}</Alert>}
          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <Input label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!email}>Send reset link</Button>
          </form>
        </>
      )}
    </>
  );
}
