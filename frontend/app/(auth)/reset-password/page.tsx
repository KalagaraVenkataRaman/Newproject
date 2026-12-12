"use client";

import Link from "next/link";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PasswordInput, StrengthMeter } from "@/components/auth/PasswordInput";
import { Alert, Button } from "@/components/ui";
import { api, ApiError } from "@/services/api";

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Local mode: ?token=…   Supabase: #access_token=…&type=recovery
    const hash = new URLSearchParams(window.location.hash.slice(1));
    setToken(params.get("token") ?? hash.get("access_token"));
  }, [params]);

  const mismatch = confirm.length > 0 && confirm !== password;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token || mismatch) return;
    setError(null);
    setBusy(true);
    try {
      await api.resetPassword(token, password);
      router.replace("/login?reset=1");
    } catch (err) {
      setError(err instanceof ApiError ? (err.fieldErrors.password ?? err.message) : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  if (token === undefined) return null;
  if (token === null) {
    return (
      <Alert tone="warning" title="Reset link missing or incomplete"
        action={<Link className="font-semibold text-forest-700" href="/forgot-password">Request a new link →</Link>}>
        Open the full link from your email, or request a new one.
      </Alert>
    );
  }

  return (
    <>
      <h1 className="font-display text-3xl font-semibold text-forest-950 sm:text-4xl">Choose a new password</h1>
      <p className="mt-2 text-ink-muted">Use at least 8 characters with letters and numbers.</p>
      {error && <Alert tone="danger" className="mt-6">{error}</Alert>}
      <form onSubmit={onSubmit} className="mt-8 space-y-5">
        <PasswordInput label="New password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <StrengthMeter password={password} />
        <PasswordInput label="Confirm password" autoComplete="new-password" required value={confirm}
          onChange={(e) => setConfirm(e.target.value)} error={mismatch ? "Passwords don't match." : undefined} />
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!password || mismatch || !confirm}>Update password</Button>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return <Suspense><ResetForm /></Suspense>;
}
