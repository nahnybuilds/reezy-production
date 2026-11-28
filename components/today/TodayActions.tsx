"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { declineReflection } from "@/app/actions/reading";
import { CheckInSheet, type CheckInBook } from "@/components/checkin/CheckInSheet";
import { Button } from "@/components/ui/Button";
import type { ReflectionPrompt } from "@/lib/reading/reflection-server";

/**
 * Log progress (the one big button) · Leave a Thought (quieter) — DESIGN §2 Today.
 * A reflection offered at check-in and left unanswered waits here as a compact pink card (D37).
 */
export function TodayActions({ book, olWorkKey, waiting }: { book: CheckInBook; olWorkKey: string; waiting: ReflectionPrompt | null }) {
  const [sheet, setSheet] = useState<null | "progress" | "thought" | "reflection">(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [skipError, setSkipError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function skip() {
    if (!waiting) return;
    setSkipError(null);
    startTransition(async () => {
      const res = await declineReflection(waiting.eventId, "skipped");
      if (!res.ok) setSkipError(res.message);
    });
  }

  return (
    <div className="mt-6 flex flex-col items-center gap-1">
      {waiting && (
        <section aria-label="A Thought to revisit" className="mb-5 w-full rounded-block bg-pink p-4 text-left">
          <p className="text-label text-plum">Earlier you wrote · {waiting.thenLabel}</p>
          <p className="mt-1.5 line-clamp-3 text-thought text-ink">&ldquo;{waiting.body}&rdquo;</p>
          <p className="mt-2 text-body text-ink">Still feel that way?</p>
          {skipError && <p role="alert" className="mt-2 text-label text-danger">{skipError}</p>}
          <div className="mt-3 flex items-center gap-1">
            <Button size="sm" className="px-5" onClick={() => setSheet("reflection")} disabled={pending}>Respond</Button>
            <Button size="sm" variant="quiet" onPink onClick={skip} disabled={pending}>Skip</Button>
          </div>
        </section>
      )}
      <Button block onClick={() => { setNotice(null); setSheet("progress"); }}>Log progress</Button>
      <Button variant="quiet" onClick={() => { setNotice(null); setSheet("thought"); }}>Leave a Thought</Button>
      <p aria-live="polite" className="min-h-[18px] text-label text-ink-muted">
        {notice && (
          <>
            {notice} <Link href={`/book/${olWorkKey}`} className="text-plum underline underline-offset-4">See your margin</Link>
          </>
        )}
      </p>
      {sheet && (
        <CheckInSheet
          key={sheet}
          open
          book={book}
          start={sheet}
          reflection={sheet === "reflection" ? waiting : null}
          onClose={(saved) => {
            setSheet(null);
            if (saved === "thought") setNotice("Saved to your margin.");
            else if (saved === "progress") setNotice("Progress saved.");
          }}
        />
      )}
    </div>
  );
}
