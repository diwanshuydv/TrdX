import type { Metadata } from "next";
import { Tournaments } from "@/components/tournaments/Tournaments";
import { listScripts, publicIdFor } from "@/lib/engine/scenarios";

export const metadata: Metadata = {
  title: "Tournaments",
  description: "Inter-college leagues, the prop-desk talent pipeline, broker-sponsored arenas and funded evaluations.",
};

export default function TournamentsPage() {
  const pools = {
    india: listScripts("india").map((s) => publicIdFor(s.id)),
    global: listScripts("global").map((s) => publicIdFor(s.id)),
  };
  return <Tournaments pools={pools} />;
}
