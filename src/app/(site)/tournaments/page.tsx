import type { Metadata } from "next";
import { Tournaments } from "@/components/tournaments/Tournaments";
import { listScripts, publicIdFor } from "@/lib/engine/scenarios";

export const metadata: Metadata = {
  title: "Tournaments",
  description: "Leagues and cups planned for TrdX, and the fair-play rules they will use.",
};

export default function TournamentsPage() {
  const pools = {
    india: listScripts("india").map((s) => publicIdFor(s.id)),
    global: listScripts("global").map((s) => publicIdFor(s.id)),
  };
  return <Tournaments pools={pools} />;
}
