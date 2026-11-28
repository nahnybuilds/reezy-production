"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";

/** Friendly error state (Phase 7): nothing technical on screen; books and Thoughts are safe in the database. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col justify-center gap-3 px-6">
      <h1 className="text-title">Something went wrong.</h1>
      <p className="text-body text-ink-muted">Your books and Thoughts are safe. Try again in a moment.</p>
      <div className="mt-2 flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Link href="/" className="inline-flex h-13 items-center px-3 text-body text-ink-muted">Go to Today</Link>
      </div>
    </main>
  );
}
