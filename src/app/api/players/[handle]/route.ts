import { connection } from "next/server";
import { currentSession, jsonError } from "@/lib/server/auth";
import { findUserByHandle, listMatches, toPublicPlayer } from "@/lib/server/users";

/**
 * GET /api/players/<handle> returns a player's public profile and history.
 * Private profiles are visible only to their owner.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/players/[handle]">) {
  await connection();
  const { handle } = await ctx.params;
  const player = findUserByHandle(handle.toLowerCase());
  if (!player) return jsonError("No player with that handle.", 404);
  const viewer = await currentSession();
  const isOwner = viewer?.account.id === player.id;
  if (!player.settings.publicProfile && !isOwner) return jsonError("This profile is private.", 403);
  return Response.json({ player: toPublicPlayer(player), history: listMatches(player.id), isOwner });
}
