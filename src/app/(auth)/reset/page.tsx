import type { Metadata } from "next";
import { ResetForm } from "@/components/auth/ResetForms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function ResetPage() {
  return <ResetForm />;
}
