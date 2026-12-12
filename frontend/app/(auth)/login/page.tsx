"use client";

import Link from "next/link";
import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { GuestOnly, safeNext } from "@/components/auth/GuestOnly";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Alert, Button, Input } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/services/api";

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email.trim(), password);
      router.replace(safeNext(params.get("next")));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="font-display text-3xl font-semibold text-forest-950 sm:text-4xl">Welcome back</h1>
      <p className="mt-2 text-ink-muted">Sign in to see your crop reports and farm dashboard.</p>

      {params.get("reset") === "1" && (
        <Alert tone="success" title="Password updated" className="mt-6">Sign in with your new password.</Alert>
      )}
      {params.get("confirm") === "1" && (
        <Alert tone="info" title="Check your email" className="mt-6">Confirm your email address, then sign in.</Alert>
      )}
      {error && <Alert tone="danger" title="Couldn't sign in" className="mt-6">{error}</Alert>}

      <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
        <Input label="Email" type="email" autoComplete="email" inputMode="email" required value={email}
          onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        <div className="space-y-2">
          <PasswordInput label="Password" autoComplete="current-password" required value={password}
            onChange={(e) => setPassword(e.target.value)} />
          <div className="text-right">
            <Link href="/forgot-password" className="text-sm font-semibold text-forest-700 hover:text-forest-900">Forgot password?</Link>
          </div>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!email || !password}
          rightIcon={<ArrowRight className="h-5 w-5" />}>
          Sign in
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-ink-muted">
        New to AgriSmart AI?{" "}
        <Link href={`/register${params.get("next") ? `?next=${encodeURIComponent(params.get("next")!)}` : ""}`}
          className="font-semibold text-forest-700 hover:text-forest-900">Create a free account</Link>
      </p>
    </>
  );
}

export default function LoginPage() {
  return (
    <GuestOnly>
      <Suspense>
        <LoginForm />
      </Suspense>
    </GuestOnly>
  );
}
