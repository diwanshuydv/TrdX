import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Terminal } from "@/components/terminal/Terminal";
import { loadMatchSetup } from "@/lib/engine/service";

export const metadata: Metadata = {
  title: "Blind Battle",
  robots: { index: false },
};

async function TerminalLoader({
  params,
  searchParams,
}: {
  params: Promise<{ matchId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { matchId } = await params;
  const sp = await searchParams;
  const setup = loadMatchSetup(matchId);
  if (!setup) notFound();
  // The rival is matched to the player's rating, so wait for the account first.
  return (
    <RequireAuth fallback={<TerminalSkeleton />}>
      <Terminal setup={setup} duel={sp.duel === "1"} />
    </RequireAuth>
  );
}

function TerminalSkeleton() {
  return (
    <div className="flex h-dvh flex-col bg-canvas">
      <div className="glass m-2 h-[49px] rounded-xl border border-line" />
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="size-5 animate-spin text-lo" />
      </div>
    </div>
  );
}

export default function PlayPage({ params, searchParams }: PageProps<"/arena/play/[matchId]">) {
  return (
    <Suspense fallback={<TerminalSkeleton />}>
      <TerminalLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
