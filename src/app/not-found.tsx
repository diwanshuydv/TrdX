import { ArrowLeft, EyeOff } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Navbar } from "@/components/shell/Navbar";
import { Footer } from "@/components/shell/Footer";

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main id="main" className="flex-1">
        <div className="relative isolate flex min-h-[70vh] items-center justify-center overflow-hidden px-5">
          <div aria-hidden className="bg-grid mask-fade-radial absolute inset-0 -z-10" />
          <div className="flex max-w-md flex-col items-center gap-5 text-center">
            <span className="inline-flex size-11 items-center justify-center rounded-xl border border-line bg-surface shadow-card">
              <EyeOff className="size-5 text-mid" />
            </span>
            <p className="num text-xs tracking-[0.2em] text-lo">ERR 404 · SCENARIO MASKED</p>
            <h1 className="text-3xl font-semibold tracking-[-0.03em]">This chart hasn&apos;t been revealed yet.</h1>
            <p className="text-[15px] leading-relaxed text-mid">
              The page you&apos;re looking for doesn&apos;t exist, or the match link has expired.
            </p>
            <ButtonLink href="/" variant="secondary">
              <ArrowLeft className="size-4" />
              Back to the arena floor
            </ButtonLink>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
