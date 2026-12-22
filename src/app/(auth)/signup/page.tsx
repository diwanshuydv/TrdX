import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm, AuthFormWithParams } from "@/components/auth/AuthForm";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a free TrdX account to play ranked blind replay battles.",
};

export default function SignupPage() {
  return (
    <Suspense fallback={<AuthForm kind="signup" next={null} />}>
      <AuthFormWithParams kind="signup" />
    </Suspense>
  );
}
