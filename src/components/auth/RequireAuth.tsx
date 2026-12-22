"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAppStore } from "@/store/useAppStore";

/**
 * Renders children only for a signed-in player. Guests are sent to the
 * login page, which returns them here afterwards.
 */
export function RequireAuth({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const status = useAppStore((s) => s.authStatus);
  const router = useRouter();

  useEffect(() => {
    if (status !== "guest") return;
    const next = window.location.pathname + window.location.search;
    router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [status, router]);

  if (status !== "authed") {
    return (
      fallback ?? (
        <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true">
          <span className="size-5 animate-spin rounded-full border-2 border-line-strong border-t-hi" />
          <span className="sr-only">Loading your account</span>
        </div>
      )
    );
  }
  return <>{children}</>;
}
