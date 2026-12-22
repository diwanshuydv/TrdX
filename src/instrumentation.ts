/** Stop a misconfigured production server at startup instead of at the first match. */
export async function register() {
  // The import stays inside this check so node:crypto is kept out of the Edge bundle.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build") return;
    const { matchSecretProblem } = await import("@/lib/engine/token");
    const problem = matchSecretProblem();
    if (problem) throw new Error(`[trdx] ${problem}. Generate one with: openssl rand -base64 32`);
    if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
      console.warn("[trdx] RESEND_API_KEY or EMAIL_FROM is not set, so password reset emails are off.");
    }
  }
}
