import { crossSiteBlocked, endSession } from "@/lib/server/auth";

/** POST /api/auth/logout ends the current session. */
export async function POST(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  await endSession();
  return Response.json({ ok: true });
}
