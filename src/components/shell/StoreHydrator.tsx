"use client";

import { useEffect } from "react";
import { useAppStore } from "@/store/useAppStore";

/**
 * Reads persisted preferences after mount. The server and the first client
 * render both use defaults, so there is never a hydration mismatch.
 */
export function StoreHydrator() {
  useEffect(() => {
    const done = () => {
      const s = useAppStore.getState();
      document.documentElement.dataset.mode = s.mode;
      s.setHydrated();
    };
    const result = useAppStore.persist.rehydrate();
    if (result instanceof Promise) result.then(done);
    else done();
  }, []);
  return null;
}
