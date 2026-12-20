"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";

export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-5 text-center">
      <span className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface">
        <AlertTriangle className="size-5 text-gold" />
      </span>
      <h1 className="text-2xl font-semibold tracking-tight">Something slipped.</h1>
      <p className="max-w-sm text-sm text-mid">This page hit an unexpected error. Your rating and history are safe on this device.</p>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={reset}>
          <RotateCcw className="size-4" />
          Try again
        </Button>
        <ButtonLink href="/">Home</ButtonLink>
      </div>
    </div>
  );
}
