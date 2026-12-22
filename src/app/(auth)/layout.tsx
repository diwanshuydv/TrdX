import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Logo />
        <Link href="/" className="text-[13px] text-lo transition-colors hover:text-hi">
          Back to site
        </Link>
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-5 pt-[6vh] pb-16 sm:items-center sm:pt-0">
        {children}
      </main>
    </div>
  );
}
