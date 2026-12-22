import { BRAND } from "@/lib/brand";

/**
 * Outgoing email (server only), sent through Resend's HTTP API.
 * Needs RESEND_API_KEY and EMAIL_FROM. Without them, development prints the
 * message to the console and production reports that email is unavailable.
 */

export function emailAvailable(): boolean {
  return process.env.NODE_ENV !== "production" || !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

async function send(to: string, subject: string, text: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not configured");
    console.info(`[trdx] email to ${to}\n${subject}\n\n${text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to, subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Email provider answered ${res.status}`);
}

/** Links use the configured site URL, never the request's Host header, which a caller can forge. */
export async function sendPasswordReset(to: string, token: string, minutes: number): Promise<void> {
  const base = process.env.NODE_ENV === "production" ? BRAND.url : "http://localhost:3000";
  await send(
    to,
    `Reset your ${BRAND.name} password`,
    [
      `Someone asked to reset the password for your ${BRAND.name} account.`,
      "",
      `Open this link within ${minutes} minutes to choose a new one:`,
      // The token sits in the fragment so it stays out of server logs and referrers.
      `${base}/reset#${token}`,
      "",
      "If this wasn't you, ignore this email. Your password has not changed.",
    ].join("\n"),
  );
}
