"use client";

import { Lock, UserX } from "lucide-react";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { api, ApiError } from "@/lib/account/client";
import type { MatchRecord } from "@/lib/account/record";
import type { PublicPlayer } from "@/lib/account/types";
import { ProfileView } from "./Profile";

type State =
  | { kind: "loading" }
  | { kind: "ok"; player: PublicPlayer; history: MatchRecord[]; isOwner: boolean }
  | { kind: "error"; status: number; message: string };

/** Any player's public profile at /u/<handle>. */
export function PublicProfile({ handle }: { handle: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let live = true;
    api<{ player: PublicPlayer; history: MatchRecord[]; isOwner: boolean }>(`/api/players/${encodeURIComponent(handle)}`)
      .then((d) => live && setState({ kind: "ok", ...d }))
      .catch((e) => {
        if (!live) return;
        const err = e instanceof ApiError ? e : new ApiError("Could not load this profile.", 0);
        setState({ kind: "error", status: err.status, message: err.message });
      });
    return () => {
      live = false;
    };
  }, [handle]);

  if (state.kind === "loading") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true">
        <span className="size-5 animate-spin rounded-full border-2 border-line-strong border-t-hi" />
      </div>
    );
  }
  if (state.kind === "error") {
    const Icon = state.status === 403 ? Lock : UserX;
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
        <span className="glass flex size-12 items-center justify-center rounded-2xl border border-line">
          <Icon className="size-5 text-lo" />
        </span>
        <h1 className="text-xl font-medium text-hi">{state.message}</h1>
        <ButtonLink href="/leaderboard" variant="secondary">
          Browse the leaderboard
        </ButtonLink>
      </div>
    );
  }
  return <ProfileView player={state.player} history={state.history} isOwner={state.isOwner} />;
}
