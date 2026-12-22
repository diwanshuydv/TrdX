"use client";

import { useEffect } from "react";
import { api } from "@/lib/account/client";
import { useAppStore, type SessionPayload } from "@/store/useAppStore";

/**
 * Reads device preferences after mount, then loads the signed-in account.
 * The server and the first client render both use defaults, so there is
 * never a hydration mismatch.
 */
export function StoreHydrator() {
  useEffect(() => {
    let cancelled = false;
    const loadSession = () =>
      api<SessionPayload | { account: null }>("/api/me")
        .then((s) => !cancelled && useAppStore.getState().setSession(s.account ? (s as SessionPayload) : null))
        .catch(() => !cancelled && useAppStore.getState().setSession(null));

    const done = () => {
      const s = useAppStore.getState();
      document.documentElement.dataset.mode = s.mode;
      s.setHydrated();
      void loadSession();
    };
    const result = useAppStore.persist.rehydrate();
    if (result instanceof Promise) result.then(done);
    else done();
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
