"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { toPublic } from "@/components/profile/toPublic";
import { useAppStore } from "@/store/useAppStore";
import { ProfileView } from "./Profile";

function Inner() {
  const account = useAppStore((s) => s.account)!;
  const history = useAppStore((s) => s.history);
  return (
    <ProfileView
      player={toPublic(account)}
      history={history}
      isOwner
      isPublic={account.settings.publicProfile}
    />
  );
}

/** The signed-in player's own profile at /profile. */
export function OwnProfile() {
  return (
    <RequireAuth>
      <Inner />
    </RequireAuth>
  );
}
