import { connection } from "next/server";
import { db } from "@/lib/server/db";

/** GET /api/health answers 200 when the server can reach its database. */
export async function GET() {
  await connection();
  try {
    db().prepare("SELECT 1").get();
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[trdx] health check failed", err);
    return Response.json({ ok: false }, { status: 503 });
  }
}
