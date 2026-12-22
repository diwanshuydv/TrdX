import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicProfile } from "@/components/profile/PublicProfile";

export const metadata: Metadata = {
  title: "Trader profile",
  description: "Rating, battle records and verified skill scorecard of a TrdX player.",
};

async function Loader({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  return <PublicProfile handle={handle.toLowerCase()} />;
}

export default function PlayerPage({ params }: PageProps<"/u/[handle]">) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Loader params={params} />
    </Suspense>
  );
}
