import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth/ResetForms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function ForgotPage() {
  return <ForgotForm />;
}
