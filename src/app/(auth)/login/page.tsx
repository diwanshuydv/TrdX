import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm, AuthFormWithParams } from "@/components/auth/AuthForm";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to your TrdX trader account.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthForm kind="login" next={null} />}>
      <AuthFormWithParams kind="login" />
    </Suspense>
  );
}
