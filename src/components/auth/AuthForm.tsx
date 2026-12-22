"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, StrengthMeter } from "@/components/ui/Field";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { LogoMark } from "@/components/ui/Logo";
import { api, ApiError, safeNext } from "@/lib/account/client";
import {
  displayNameError,
  emailError,
  normalizeEmail,
  passwordError,
  passwordStrength,
  type Account,
} from "@/lib/account/types";
import { easeOut } from "@/lib/design/motion";
import type { MarketMode } from "@/lib/types/domain";
import { useAppStore, type SessionPayload } from "@/store/useAppStore";

type Kind = "login" | "signup";
type Errors = Partial<Record<"email" | "password" | "displayName" | "form", string>>;

const MARKET_OPTIONS = [
  { value: "india" as const, label: "India · ₹", ariaLabel: "India: NSE replays in rupees" },
  { value: "global" as const, label: "Global · $", ariaLabel: "Global: forex and commodities in dollars" },
];

export function AuthFormWithParams({ kind }: { kind: Kind }) {
  const next = useSearchParams().get("next");
  return <AuthForm kind={kind} next={next} />;
}

export function AuthForm({ kind, next }: { kind: Kind; next: string | null }) {
  const router = useRouter();
  const status = useAppStore((s) => s.authStatus);
  const storeMode = useAppStore((s) => s.mode);
  const setSession = useAppStore((s) => s.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [market, setMarket] = useState<MarketMode | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const dest = safeNext(next);
  const isSignup = kind === "signup";
  const chosenMarket = market ?? storeMode;

  // Already signed in: go straight on.
  useEffect(() => {
    if (status === "authed" && !busy) router.replace(dest);
  }, [status, busy, dest, router]);

  const validate = (): Errors => {
    const e: Errors = {};
    const em = emailError(normalizeEmail(email));
    if (em) e.email = em;
    if (isSignup) {
      const dn = displayNameError(displayName);
      if (dn) e.displayName = dn;
      const pw = passwordError(password);
      if (pw) e.password = pw;
    } else if (!password) {
      e.password = "Enter your password.";
    }
    return e;
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const local = validate();
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      if (isSignup) {
        const { account } = await api<{ account: Account }>("/api/auth/signup", {
          body: { email, password, displayName: displayName.trim(), mode: chosenMarket },
        });
        setSession({ account, history: [] });
      } else {
        const { account } = await api<{ account: Account }>("/api/auth/login", { body: { email, password } });
        const me = await api<SessionPayload | { account: null }>("/api/me");
        setSession(me.account ? (me as SessionPayload) : { account, history: [] });
      }
      router.replace(dest);
    } catch (err) {
      const e = err instanceof ApiError ? err : new ApiError("Something went wrong. Try again.", 0);
      const field = e.field as keyof Errors | undefined;
      setErrors(field && ["email", "password", "displayName"].includes(field) ? { [field]: e.message } : { form: e.message });
      setBusy(false);
    }
  };

  const altHref = `${isSignup ? "/login" : "/signup"}${next ? `?next=${encodeURIComponent(dest)}` : ""}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: easeOut }}
      className="w-full max-w-[420px]"
    >
      <div className="glass-strong rounded-3xl border border-line p-7 sm:p-9">
        <div className="mb-8 flex flex-col gap-4">
          <LogoMark size={40} />
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-medium tracking-[-0.02em] text-hi">
              {isSignup ? "Create your trader account" : "Welcome back"}
            </h1>
            <p className="text-sm text-mid">
              {isSignup
                ? "Your rating, battle records and scorecard live on this account."
                : "Log in to pick up your rating and battle history."}
            </p>
          </div>
        </div>

        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
          {isSignup && (
            <Field
              label="Display name"
              name="name"
              autoComplete="nickname"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={28}
              error={errors.displayName}
              placeholder="How rivals will see you"
            />
          )}
          <Field
            label="Email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus={!isSignup}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            placeholder="you@example.com"
          />
          <div className="flex flex-col gap-2.5">
            <Field
              label="Password"
              name="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              aside={
                isSignup ? undefined : (
                  <Link href="/forgot" className="text-xs text-lo underline-offset-4 hover:text-hi hover:underline">
                    Forgot password?
                  </Link>
                )
              }
              hint={isSignup ? "At least 8 characters, with a letter and a number." : undefined}
            />
            {isSignup && password && <StrengthMeter score={passwordStrength(password)} />}
          </div>

          {isSignup && (
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-medium text-mid">Main market</span>
              <SegmentedControl<MarketMode>
                label="Main market"
                value={chosenMarket}
                onChange={setMarket}
                options={MARKET_OPTIONS}
                className="w-full [&>*]:flex-1"
              />
              <span className="text-xs text-lo">You can switch any time in Settings.</span>
            </div>
          )}

          {errors.form && (
            <p role="alert" className="rounded-lg border border-loss/25 bg-loss-soft px-3 py-2.5 text-sm text-loss">
              {errors.form}
            </p>
          )}

          <Button type="submit" size="lg" disabled={busy} className="mt-1 w-full">
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            {isSignup ? "Create account" : "Log in"}
            {!busy && <ArrowRight className="size-4" />}
          </Button>
        </form>
      </div>

      <p className="mt-6 text-center text-sm text-lo">
        {isSignup ? "Already have an account? " : "New to TrdX? "}
        <Link href={altHref} className="font-medium text-hi underline-offset-4 hover:underline">
          {isSignup ? "Log in" : "Create a free account"}
        </Link>
      </p>
      {isSignup && (
        <p className="mt-3 text-center text-xs leading-relaxed text-faint">
          Paper trading only, for players aged 18 and over. By creating an account you agree to the{" "}
          <Link href="/terms" className="text-lo underline-offset-4 hover:text-hi hover:underline">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-lo underline-offset-4 hover:text-hi hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      )}
    </motion.div>
  );
}
