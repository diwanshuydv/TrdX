"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";

export default function TerminalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-canvas px-5 text-center">
      <AlertTriangle className="size-6 text-gold" />
      <h1 className="text-xl font-semibold tracking-tight">The terminal crashed.</h1>
      <p className="max-w-sm text-sm text-mid">The match was not scored. Reload to try again, or head back to the lobby.</p>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={reset}>
          <RotateCcw className="size-4" />
          Reload terminal
        </Button>
        <ButtonLink href="/arena">Back to lobby</ButtonLink>
      </div>
    </div>
  );
}
