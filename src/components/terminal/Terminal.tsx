"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { fade } from "@/lib/design/motion";
import type { MatchSetupPayload } from "@/lib/engine/service";
import type { ScoreResponse } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";
import { useMatchStore } from "@/store/useMatchStore";
import { BottomPanel } from "./BottomPanel";
import { ChartPanel } from "./ChartPanel";
import { ExecutionPanel } from "./ExecutionPanel";
import { Hud } from "./Hud";
import { ReadyOverlay } from "./ReadyOverlay";
import { Toasts } from "./Toasts";
import { MobileTradeBar } from "./MobileTradeBar";
import { ResultModal } from "./results/ResultModal";
import { buildRecord } from "@/lib/account/record";

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function Terminal({ setup, duel }: { setup: MatchSetupPayload; duel: boolean }) {
  const router = useRouter();
  const init = useMatchStore((s) => s.init);
  const phase = useMatchStore((s) => s.phase);
  const error = useMatchStore((s) => s.error);
  const hydrated = useAppStore((s) => s.hydrated);
  const initialised = useRef<string | null>(null);

  // Initialise once user data is hydrated (the ghost's rating depends on the player's Elo).
  useEffect(() => {
    if (!hydrated || initialised.current === setup.matchId) return;
    initialised.current = setup.matchId;
    init({ ...setup, duel }, useAppStore.getState().user.elo);
  }, [hydrated, setup, duel, init]);

  // Animation-frame clock.
  useEffect(() => {
    if (phase !== "live") return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      useMatchStore.getState().tick(now - last);
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // rAF stops in background tabs; keep the chess clock honest with a slow interval.
    const id = window.setInterval(() => {
      if (document.hidden) {
        const now = performance.now();
        useMatchStore.getState().tick(now - last);
        last = now;
      }
    }, 500);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(id);
    };
  }, [phase]);

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const s = useMatchStore.getState();
      if (s.phase !== "live") return;
      const k = e.key.toLowerCase();
      if (k === "b") s.market("buy");
      else if (k === "s") s.market("sell");
      else if (k === "x") s.closePosition();
      else if (k === "f") s.flatten();
      else if (e.key === " ") s.togglePlay();
      else if (e.key === "ArrowRight") s.stepBar();
      else if (["1", "2", "3", "4"].includes(e.key)) s.setTicket({ sizePct: [0.1, 0.25, 0.5, 1][Number(e.key) - 1] });
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Warn before leaving a live match.
  useEffect(() => {
    if (phase !== "live") return;
    const onBefore = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
  }, [phase]);

  const submit = useCallback(async () => {
    const s = useMatchStore.getState();
    const app = useAppStore.getState();
    if (!s.setup || !s.token) return;
    try {
      const res = await fetch("/api/match/score", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          matchId: s.setup.matchId,
          token: s.token,
          actions: s.actions,
          lastBar: s.cursor,
          duel: s.setup.duel,
        }),
      });
      const data = (await res.json()) as ScoreResponse | { error: string };
      if (!res.ok || "error" in data) throw new Error("error" in data ? data.error : "Scoring failed");
      s.setResult(data);
      // Already saved on the server; mirror it so profile and lobby update without a refetch.
      app.recordMatch(buildRecord(data, s.setup, new Date().toISOString()));
    } catch (e) {
      s.setError(e instanceof Error ? e.message : "Scoring failed");
    }
  }, []);

  useEffect(() => {
    if (phase === "scoring") void submit();
  }, [phase, submit]);

  const exit = () => {
    if (useMatchStore.getState().phase === "live" && !window.confirm("Leave the match? It will not be scored.")) return;
    router.push("/arena");
  };

  return (
    <div className="relative flex h-dvh flex-col gap-2 overflow-hidden p-2 max-lg:h-auto max-lg:min-h-dvh max-lg:overflow-visible max-lg:pb-20">
      <Hud onExit={exit} />
      <div className="relative grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="glass flex min-h-0 flex-col overflow-hidden rounded-xl border border-line max-lg:h-[70dvh]">
          <ChartPanel />
          <BottomPanel />
        </div>
        <ExecutionPanel />

        {!hydrated && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-xl bg-canvas">
            <Loader2 className="size-5 animate-spin text-lo" />
          </div>
        )}
        {hydrated && phase === "ready" && <ReadyOverlay />}
        <AnimatePresence>
          {phase === "scoring" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={fade}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 rounded-xl bg-canvas/60 backdrop-blur-md"
            >
              <Loader2 className="size-6 animate-spin text-mid" />
              <p className="text-sm text-mid">Final bell. The server is re-running every fill…</p>
              <p className="num text-xs text-lo">Fees · slippage · ghost replay · integrity checks · post-mortem</p>
            </motion.div>
          )}
          {phase === "error" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 rounded-xl bg-canvas/70 p-6 text-center backdrop-blur-md"
            >
              <AlertTriangle className="size-6 text-gold" />
              <p className="max-w-sm text-sm text-mid">Scoring failed: {error}</p>
              <Button
                variant="secondary"
                onClick={() => {
                  useMatchStore.getState().setScoring();
                }}
              >
                <RotateCcw className="size-4" />
                Retry
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {phase === "scored" && <ResultModal />}
      <MobileTradeBar />
      <Toasts />
    </div>
  );
}
