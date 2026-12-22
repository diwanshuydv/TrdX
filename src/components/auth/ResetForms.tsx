"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, StrengthMeter } from "@/components/ui/Field";
import { LogoMark } from "@/components/ui/Logo";
import { api, ApiError } from "@/lib/account/client";
import { emailError, normalizeEmail, passwordError, passwordStrength } from "@/lib/account/types";
import { useAppStore } from "@/store/useAppStore";

function Panel({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="w-full max-w-[420px]">
      <div className="glass-strong rounded-3xl border border-line p-7 sm:p-9">
        <div className="mb-8 flex flex-col gap-4">
          <LogoMark size={40} />
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-medium tracking-[-0.02em] text-hi">{title}</h1>
            <p className="text-sm text-mid">{sub}</p>
          </div>
        </div>
        {children}
      </div>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-medium text-hi underline-offset-4 hover:underline">
          Back to log in
        </Link>
      </p>
    </div>
  );
}

const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Try again.");

/** Ask for a reset link. */
export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const err = emailError(normalizeEmail(email));
    setError(err);
    if (err) return;
    setBusy(true);
    try {
      await api("/api/auth/forgot", { body: { email } });
      setSent(true);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <Panel title="Check your email" sub="If that address has an account, a reset link is on its way. It works for 30 minutes.">
        <p className="text-sm text-lo">Nothing there? Look in spam, or check the address and try again.</p>
      </Panel>
    );
  }
  return (
    <Panel title="Reset your password" sub="Enter your account email and we'll send you a link.">
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        <Field label="Email" name="email" type="email" inputMode="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
        <Button type="submit" size="lg" disabled={busy} className="w-full">
          {busy && <Loader2 className="size-4 animate-spin" />}
          Send reset link
        </Button>
      </form>
    </Panel>
  );
}

/** Choose a new password. The token arrives in the URL fragment and never reaches server logs. */
export function ResetForm() {
  const setSession = useAppStore((s) => s.setSession);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const err = passwordError(password);
    setError(err);
    if (err) return;
    setBusy(true);
    try {
      await api("/api/auth/reset", { body: { token: window.location.hash.slice(1), password } });
      // Every device was signed out, including this one.
      setSession(null);
      setDone(true);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Panel title="Password changed" sub="You've been signed out everywhere. Log in with your new password.">
        <ButtonLink href="/login" size="lg" className="w-full">
          Log in
        </ButtonLink>
      </Panel>
    );
  }
  return (
    <Panel title="Choose a new password" sub="This signs you out on every device.">
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2.5">
          <Field
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error}
            hint="At least 8 characters, with a letter and a number."
          />
          {password && <StrengthMeter score={passwordStrength(password)} />}
        </div>
        <Button type="submit" size="lg" disabled={busy} className="w-full">
          {busy && <Loader2 className="size-4 animate-spin" />}
          Change password
        </Button>
      </form>
    </Panel>
  );
}
