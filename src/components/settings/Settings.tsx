"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, Download, ExternalLink, Laptop, Loader2, LogOut, Smartphone, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Avatar } from "@/components/shell/AccountMenu";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink, buttonClasses } from "@/components/ui/Button";
import { Field, inputClasses, StrengthMeter, Switch } from "@/components/ui/Field";
import { api, ApiError } from "@/lib/account/client";
import {
  displayNameError,
  handleError,
  LIMITS,
  passwordError,
  passwordStrength,
  type Account,
  type SessionInfo,
} from "@/lib/account/types";
import { cn } from "@/lib/cn";
import { fade, spring } from "@/lib/design/motion";
import { FORMATS, type MatchFormatId } from "@/lib/engine/formats";
import { COLLEGES } from "@/lib/leaderboard/data";
import { getMarket } from "@/lib/market/config";
import { formatMoney } from "@/lib/market/format";
import type { MarketMode } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";

const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "market", label: "Market and trading" },
  { id: "privacy", label: "Privacy" },
  { id: "security", label: "Login and security" },
  { id: "plan", label: "Plan" },
  { id: "data", label: "Your data" },
] as const;

const MARKET_POINTS: Record<MarketMode, string[]> = {
  india: ["NSE fee model: brokerage, STT, GST, stamp duty", "Nifty, Bank Nifty and large-cap replays", "College leagues and prop-desk pipeline"],
  global: ["Spread plus per-lot commission", "FX majors, gold and US100 replays", "Sponsored cash arenas, anti-hedging checks"],
};

/* ---------------- Shared pieces ---------------- */

function Card({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="glass scroll-mt-24 rounded-2xl border border-line">
      <header className="border-b border-line px-5 py-4 sm:px-6">
        <h2 id={`${id}-title`} className="text-[15px] font-medium tracking-tight text-hi">
          {title}
        </h2>
        {description && <p className="mt-0.5 text-[13px] text-lo">{description}</p>}
      </header>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

function Row({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line py-4 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm text-hi">{title}</span>
        {description && <span className="text-[13px] text-lo">{description}</span>}
      </div>
      {children}
    </div>
  );
}

function Saved({ show, text = "Saved" }: { show: boolean; text?: string }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.span
          initial={{ opacity: 0, x: -4 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={fade}
          className="flex items-center gap-1 text-xs text-profit"
          role="status"
        >
          <Check className="size-3.5" />
          {text}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/** Flash a "Saved" note for a moment after each successful change. */
function useFlash(ms = 1800) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => setOn(false), ms);
    return () => window.clearTimeout(t);
  }, [on, ms]);
  return [on, () => setOn(true)] as const;
}

/* ---------------- Sections ---------------- */

function ProfileSection({ account }: { account: Account }) {
  const setAccount = useAppStore((s) => s.setAccount);
  const [displayName, setDisplayName] = useState(account.displayName);
  const [handle, setHandle] = useState(account.handle);
  const [college, setCollege] = useState(account.college ?? "");
  const [country, setCountry] = useState(account.country ?? "");
  const [bio, setBio] = useState(account.bio ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [saved, flash] = useFlash();

  const dirty =
    displayName !== account.displayName ||
    handle !== account.handle ||
    college !== (account.college ?? "") ||
    country !== (account.country ?? "") ||
    bio !== (account.bio ?? "");

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    const dn = displayNameError(displayName);
    if (dn) local.displayName = dn;
    const h = handleError(handle);
    if (h) local.handle = h;
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      const { account: next } = await api<{ account: Account }>("/api/me", {
        method: "PATCH",
        body: { displayName, handle, college: college || null, country: country || null, bio: bio || null },
      });
      setAccount(next);
      flash();
    } catch (err) {
      const e2 = err instanceof ApiError ? err : new ApiError("Could not save.", 0);
      setErrors({ [e2.field ?? "form"]: e2.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card id="profile" title="Profile" description="How other players see you on leaderboards, duels and your public page.">
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <Avatar name={displayName || account.displayName} elo={account.elo} size={56} className="rounded-2xl" />
          <div className="flex flex-col text-[13px]">
            <span className="text-hi">Avatar uses your initials and tier crest</span>
            <span className="text-lo">It updates as your rating moves between tiers.</span>
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Display name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={LIMITS.displayNameMax}
            error={errors.displayName}
            autoComplete="nickname"
          />
          <Field
            label="Handle"
            prefix="/u/"
            value={handle}
            onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
            maxLength={LIMITS.handleMax}
            error={errors.handle}
            hint="Your public profile address."
            autoCapitalize="none"
            spellCheck={false}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="college" className="text-[13px] font-medium text-mid">
              College team
            </label>
            <select id="college" value={college} onChange={(e) => setCollege(e.target.value)} className={cn(inputClasses, "appearance-none")}>
              <option value="">No college team</option>
              {COLLEGES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {errors.college && <p className="text-xs text-loss">{errors.college}</p>}
          </div>
          <Field
            label="Country or city"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            maxLength={LIMITS.countryMax}
            placeholder="Optional"
            autoComplete="country-name"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <label htmlFor="bio" className="text-[13px] font-medium text-mid">
              Bio
            </label>
            <span className="num text-[11px] text-faint">
              {bio.length}/{LIMITS.bioMax}
            </span>
          </div>
          <textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value.slice(0, LIMITS.bioMax))}
            rows={3}
            placeholder="Your style in a line or two. Optional."
            className={cn(inputClasses, "h-auto resize-none py-2.5 leading-relaxed")}
          />
        </div>
        {errors.form && <p className="text-sm text-loss">{errors.form}</p>}
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" disabled={!dirty || busy}>
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Save profile
          </Button>
          <Saved show={saved} />
        </div>
      </form>
    </Card>
  );
}

function MarketSection({ account }: { account: Account }) {
  const updateSettings = useAppStore((s) => s.updateSettings);
  const mode = useAppStore((s) => s.mode);
  const blind = useAppStore((s) => s.blindMode);
  const [saved, flash] = useFlash();
  const save = async (patch: Parameters<typeof updateSettings>[0]) => {
    await updateSettings(patch);
    flash();
  };

  return (
    <Card id="market" title="Market and trading" description="Pick the market you compete in. Ratings carry across, records are kept per market.">
      <div role="radiogroup" aria-label="Market" className="grid gap-3 sm:grid-cols-2">
        {(["india", "global"] as const).map((mk) => {
          const m = getMarket(mk);
          const active = mode === mk;
          return (
            <button
              key={mk}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => !active && void save({ mode: mk })}
              className={cn(
                "relative flex flex-col gap-3 rounded-xl border p-4 text-left transition-colors",
                active ? "border-white/25 bg-white/[0.07]" : "border-line bg-white/[0.02] hover:border-line-strong hover:bg-white/[0.04]",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[15px] font-medium text-hi">{mk === "india" ? "India" : "Global"}</span>
                <span
                  className={cn(
                    "flex size-5 items-center justify-center rounded-full border transition-colors",
                    active ? "border-transparent bg-profit text-canvas" : "border-line-strong",
                  )}
                >
                  {active && <Check className="size-3" strokeWidth={3} />}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="num text-xl font-medium text-hi">{formatMoney(m.startingCapital, m.currency)}</span>
                <span className="text-xs text-lo">paper capital per battle · {m.currency}</span>
              </div>
              <ul className="flex flex-col gap-1.5 text-[13px] text-mid">
                {MARKET_POINTS[mk].map((p) => (
                  <li key={p} className="flex gap-2">
                    <span className="mt-[7px] size-1 shrink-0 rounded-full bg-lo" />
                    {p}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col">
        <Row title="Blind mode" description="Hide the instrument and date until the closing bell. Turn off to practise with names shown.">
          <Switch checked={blind} onChange={(v) => void save({ blindMode: v })} label="Blind mode" />
        </Row>
        <div className="flex flex-col gap-3 pt-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm text-hi">Default session length</span>
            <span className="text-[13px] text-lo">Preselected when you open the arena.</span>
          </div>
          <div role="radiogroup" aria-label="Default session length" className="grid gap-2 sm:grid-cols-3">
            {(Object.keys(FORMATS) as MatchFormatId[]).map((f) => {
              const active = account.settings.defaultFormat === f;
              return (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => !active && void save({ defaultFormat: f })}
                  className={cn(
                    "flex flex-col gap-0.5 rounded-lg border px-3 py-2.5 text-left transition-colors",
                    active ? "border-white/25 bg-white/[0.07]" : "border-line hover:border-line-strong",
                  )}
                >
                  <span className="num text-sm font-medium text-hi">{FORMATS[f].minutes} min</span>
                  <span className="text-xs text-lo">{FORMATS[f].label.replace(/^\d+-min /, "")}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="mt-4 h-4">
        <Saved show={saved} />
      </div>
    </Card>
  );
}

function PrivacySection({ account }: { account: Account }) {
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [saved, flash] = useFlash();
  const save = async (patch: Parameters<typeof updateSettings>[0]) => {
    await updateSettings(patch);
    flash();
  };
  return (
    <Card id="privacy" title="Privacy">
      <Row
        title="Public profile"
        description={
          account.settings.publicProfile ? (
            <>
              Anyone with the link can see your records at{" "}
              <Link href={`/u/${account.handle}`} className="text-mid underline-offset-4 hover:underline">
                /u/{account.handle}
              </Link>
              .
            </>
          ) : (
            "Only you can see your profile and battle history."
          )
        }
      >
        <Switch checked={account.settings.publicProfile} onChange={(v) => void save({ publicProfile: v })} label="Public profile" />
      </Row>
      <Row title="Show me on leaderboards" description="Your name, rating and averages appear in public rankings.">
        <Switch checked={account.settings.showOnLeaderboard} onChange={(v) => void save({ showOnLeaderboard: v })} label="Show me on leaderboards" />
      </Row>
      <div className="mt-3 h-4">
        <Saved show={saved} />
      </div>
    </Card>
  );
}

function EmailForm({ account }: { account: Account }) {
  const setAccount = useAppStore((s) => s.setAccount);
  const [email, setEmail] = useState(account.email);
  const [pw, setPw] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [saved, flash] = useFlash();
  const changed = email.trim().toLowerCase() !== account.email;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const { account: next } = await api<{ account: Account }>("/api/me", {
        method: "PATCH",
        body: { email, currentPassword: pw },
      });
      setAccount(next);
      setPw("");
      flash();
    } catch (err) {
      const e2 = err instanceof ApiError ? err : new ApiError("Could not save.", 0);
      setErrors({ [e2.field ?? "form"]: e2.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      <h3 className="text-sm font-medium text-hi">Email</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email address" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        {changed && (
          <Field
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            error={errors.currentPassword}
            hint="Needed to change your email."
          />
        )}
      </div>
      {errors.form && <p className="text-sm text-loss">{errors.form}</p>}
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" variant="secondary" disabled={!changed || !pw || busy}>
          {busy && <Loader2 className="size-3.5 animate-spin" />}
          Update email
        </Button>
        <Saved show={saved} text="Email updated" />
      </div>
    </form>
  );
}

function PasswordForm({ onChanged }: { onChanged: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!current) local.currentPassword = "Enter your current password.";
    const pe = passwordError(next);
    if (pe) local.newPassword = pe;
    else if (next !== confirm) local.confirm = "Passwords don't match.";
    setErrors(local);
    setDone(null);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      const r = await api<{ signedOut: number }>("/api/me/password", { body: { currentPassword: current, newPassword: next } });
      setCurrent("");
      setNext("");
      setConfirm("");
      setDone(r.signedOut ? `Password changed. Signed out ${r.signedOut} other ${r.signedOut === 1 ? "device" : "devices"}.` : "Password changed.");
      onChanged();
    } catch (err) {
      const e2 = err instanceof ApiError ? err : new ApiError("Could not change password.", 0);
      setErrors({ [e2.field ?? "form"]: e2.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-sm font-medium text-hi">Password</h3>
        <p className="text-[13px] text-lo">Changing it signs you out everywhere else.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={errors.currentPassword} />
        <div className="flex flex-col gap-2.5">
          <Field label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.newPassword} />
          {next && <StrengthMeter score={passwordStrength(next)} />}
        </div>
        <Field label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
      </div>
      {errors.form && <p className="text-sm text-loss">{errors.form}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" variant="secondary" disabled={busy || !current || !next}>
          {busy && <Loader2 className="size-3.5 animate-spin" />}
          Change password
        </Button>
        {done && (
          <span role="status" className="flex items-center gap-1 text-xs text-profit">
            <Check className="size-3.5" />
            {done}
          </span>
        )}
      </div>
    </form>
  );
}

const ago = (t: number) => {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 120) return "active now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
};

function SessionsList({ refreshKey }: { refreshKey: number }) {
  const [sessions, setSessions] = useState<SessionInfo[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ sessions: SessionInfo[] }>("/api/me/sessions")
      .then((r) => setSessions(r.sessions))
      .catch(() => setSessions([]));
  }, []);
  useEffect(load, [load, refreshKey]);

  const others = sessions?.filter((s) => !s.current).length ?? 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-medium text-hi">Signed-in devices</h3>
          <p className="text-[13px] text-lo">Sessions stay signed in for 30 days of inactivity.</p>
        </div>
        {others > 0 && (
          <Button
            size="xs"
            variant="secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await api("/api/me/sessions", { method: "DELETE" }).catch(() => null);
              setBusy(false);
              load();
            }}
          >
            Sign out other devices
          </Button>
        )}
      </div>
      <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
        {sessions === null && <li className="px-4 py-3 text-[13px] text-lo">Loading…</li>}
        {sessions?.map((s) => {
          const Icon = /iOS|Android/.test(s.device) ? Smartphone : Laptop;
          return (
            <li key={s.id} className="flex items-center gap-3 bg-canvas/30 px-4 py-3">
              <Icon className="size-4 shrink-0 text-lo" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-2 text-sm text-hi">
                  {s.device}
                  {s.current && <Badge tone="profit">This device</Badge>}
                </span>
                <span className="text-xs text-lo">
                  Signed in {new Date(s.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · {ago(s.lastSeenAt)}
                </span>
              </div>
              {!s.current && (
                <button
                  type="button"
                  onClick={async () => {
                    await api(`/api/me/sessions?id=${encodeURIComponent(s.id)}`, { method: "DELETE" }).catch(() => null);
                    load();
                  }}
                  className="text-xs text-lo underline-offset-4 hover:text-hi hover:underline"
                >
                  Sign out
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SecuritySection({ account }: { account: Account }) {
  const [refresh, setRefresh] = useState(0);
  return (
    <Card id="security" title="Login and security">
      <div className="flex flex-col gap-8">
        <EmailForm account={account} />
        <div className="h-px bg-line" />
        <PasswordForm onChanged={() => setRefresh((r) => r + 1)} />
        <div className="h-px bg-line" />
        <SessionsList refreshKey={refresh} />
        <p className="text-xs text-lo">
          Password last changed {new Date(account.passwordChangedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.
        </p>
      </div>
    </Card>
  );
}

function PlanSection({ account }: { account: Account }) {
  const m = getMarket(useAppStore((s) => s.mode));
  return (
    <Card id="plan" title="Plan">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-2 text-sm text-hi">
            {account.isPro ? "Pro" : "Free"}
            {account.isPro && <Badge tone="gold">Active</Badge>}
          </span>
          <span className="text-[13px] text-lo">
            {account.isPro
              ? "Unlimited ranked battles, full post-mortems and tournament entry."
              : `${m.freeBattlesPerDay} ranked battles a day. Pro removes the limit.`}
          </span>
        </div>
        <ButtonLink href="/pricing" size="sm" variant={account.isPro ? "secondary" : "gold"}>
          {account.isPro ? "Manage plan" : "Upgrade to Pro"}
        </ButtonLink>
      </div>
    </Card>
  );
}

function DataSection() {
  const router = useRouter();
  const logout = useAppStore((s) => s.logout);
  const setSession = useAppStore((s) => s.setSession);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onDelete = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api("/api/me", { method: "DELETE", body: { password: pw } });
      setSession(null);
      router.push("/");
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.message : "Could not delete the account.");
      setBusy(false);
    }
  };

  return (
    <Card id="data" title="Your data">
      <Row title="Export your data" description="Your account details and every recorded battle, as a JSON file.">
        <a href="/api/me/export" download className={buttonClasses("secondary", "sm")}>
          <Download className="size-3.5" />
          Export
        </a>
      </Row>
      <Row title="Log out" description="End the session on this device.">
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            await logout();
            router.push("/");
          }}
        >
          <LogOut className="size-3.5" />
          Log out
        </Button>
      </Row>
      <div className="mt-2 rounded-xl border border-loss/25 bg-loss-soft/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm text-hi">Delete account</span>
            <span className="text-[13px] text-lo">Removes your profile, rating and full battle history for good. This cannot be undone.</span>
          </div>
          {!confirmOpen && (
            <Button size="sm" variant="loss" onClick={() => setConfirmOpen(true)}>
              Delete account
            </Button>
          )}
        </div>
        <AnimatePresence>
          {confirmOpen && (
            <motion.form
              noValidate
              onSubmit={onDelete}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={spring}
              className="overflow-hidden"
            >
              <div className="mt-4 flex flex-col gap-4 border-t border-loss/20 pt-4">
                <p className="flex items-start gap-2 text-[13px] text-mid">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-loss" />
                  Type DELETE and enter your password to confirm.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Type DELETE" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
                  <Field label="Password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} error={err} />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" size="sm" variant="loss" disabled={typed !== "DELETE" || !pw || busy}>
                    {busy && <Loader2 className="size-3.5 animate-spin" />}
                    Permanently delete
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setConfirmOpen(false);
                      setPw("");
                      setTyped("");
                      setErr(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </Card>
  );
}

/* ---------------- Page ---------------- */

function SettingsInner() {
  const account = useAppStore((s) => s.account)!;
  const [active, setActive] = useState<string>("profile");

  // Content mounts after the account loads, so the browser's own jump to #hash has already passed.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, []);

  // Highlight the section in view in the side navigation.
  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pt-10 pb-16 sm:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-medium tracking-[-0.025em] text-hi">Settings</h1>
          <p className="text-sm text-mid">
            Signed in as <span className="text-hi">{account.email}</span>
          </p>
        </div>
        <ButtonLink href="/profile" size="sm" variant="secondary">
          View profile
          <ExternalLink className="size-3.5" />
        </ButtonLink>
      </header>
      <div className="grid gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="sticky top-24 flex flex-col gap-0.5">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className={cn(
                    "block rounded-lg px-3 py-2 text-[13px] transition-colors",
                    active === s.id ? "bg-white/[0.07] text-hi" : "text-lo hover:text-hi",
                  )}
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-w-0 flex-col gap-6">
          <ProfileSection account={account} />
          <MarketSection account={account} />
          <PrivacySection account={account} />
          <SecuritySection account={account} />
          <PlanSection account={account} />
          <DataSection />
        </div>
      </div>
    </div>
  );
}

export function Settings() {
  return (
    <RequireAuth>
      <SettingsInner />
    </RequireAuth>
  );
}
