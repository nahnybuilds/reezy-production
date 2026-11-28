"use client";

import { useState, useTransition } from "react";
import { declineReflection } from "@/app/actions/reading";
import { WormSlot } from "@/components/brand/WormSlot";
import { Button } from "@/components/ui/Button";
import type { ReflectionPrompt } from "@/lib/reading/reflection-server";

/** The pinned note (−1.5°): the reader's earlier words, quoted (Figma Reflection / Block, frozen D59). */
export function PinnedNote({ r, compact }: { r: ReflectionPrompt; compact?: boolean }) {
  return (
    <figure className="relative">
      {!compact && <WormSlot appearance="reflection" width={64} height={44} className="absolute -top-8 right-6 z-0" />}
      <div className="relative z-10 -rotate-[1.5deg] rounded-[6px] bg-surface p-5 shadow-note">
        <figcaption className="text-label text-plum">
          {compact ? `${r.thenLabel} · then · ${r.thenDate}` : `Earlier you wrote · ${r.thenLabel} · ${r.thenDate}`}
        </figcaption>
        <blockquote className={`mt-2 whitespace-pre-line text-quote text-ink ${compact ? "text-[19px] leading-[28px]" : ""}`}>
          &ldquo;{r.body}&rdquo;
        </blockquote>
      </div>
    </figure>
  );
}

/** "You were on p. 84. You're on p. 156 now." plus the gap line: pink dot (then) → lime dot (now). */
function GapLine({ r }: { r: ReflectionPrompt }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-ink">You were on {r.thenLabel}. You&rsquo;re on {r.nowLabel} now.</p>
      <div aria-hidden className="flex flex-col gap-1.5">
        <div className="relative h-4">
          <span className="absolute inset-x-3 top-[7px] h-0.5 bg-gap-line" />
          <span className="absolute top-0.5 left-0 size-3 rounded-full border-2 border-plum bg-pink" />
          <span className="absolute top-px right-0 size-3.5 rounded-full border-2 border-plum bg-lime" />
        </div>
        <div className="flex justify-between text-label text-ink">
          <span>{r.thenLabel} · {r.thenDate}</span>
          <span>{r.nowLabel} · today</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Step 2 when a reflection is due (D37): headline, pinned note, gap line, "Still feel that way?",
 * then three paths — Respond · Write something new instead · Not now. Responding is never required.
 */
export function ReflectionStep({ r, onRespond, onNewInstead, onDone }: { r: ReflectionPrompt; onRespond: () => void; onNewInstead: () => void; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function decline(outcome: "skipped" | "new_instead", after: () => void) {
    setError(null);
    startTransition(async () => {
      const res = await declineReflection(r.eventId, outcome);
      if (!res.ok) return setError(res.message);
      after();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <h2 className="font-brand text-[30px] leading-9 text-plum">{r.headline}</h2>
      <PinnedNote r={r} />
      <GapLine r={r} />
      <p className="text-title">Still feel that way?</p>
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
      <div className="flex flex-col gap-1 md:flex-row md:items-center">
        <Button block className="md:w-auto" onClick={onRespond} disabled={pending}>Respond</Button>
        <div className="flex items-center justify-between md:flex-1 md:justify-end">
          <Button variant="quiet" onPink onClick={() => decline("new_instead", onNewInstead)} disabled={pending}>Write something new instead</Button>
          <Button variant="quiet" onPink onClick={() => decline("skipped", onDone)} disabled={pending}>Not now</Button>
        </div>
      </div>
    </div>
  );
}
