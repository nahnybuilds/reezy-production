"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { saveThought } from "@/app/actions/reading";
import { WormSlot } from "@/components/brand/WormSlot";
import { ThoughtComposer } from "@/components/thoughts/ThoughtComposer";
import { Button } from "@/components/ui/Button";
import { FINAL_QUESTION } from "@/lib/reading/thoughts";

/**
 * Finishing a book (DESIGN §4, Figma H1–H2): a full-screen plum Rammetto moment → Look back → the final
 * question, with the reader's first Thought as a callback → Save or Skip → Your journey.
 * The answer is a Thought at 100% (D28), Just Me by default.
 */
export function FinishMoment({ userBookId, olWorkKey, title, first }: { userBookId: string; olWorkKey: string; title: string; first: { label: string; body: string } | null }) {
  const [step, setStep] = useState<"celebrate" | "question">("celebrate");
  const router = useRouter();

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  function toJourney() {
    router.push(`/book/${olWorkKey}?view=journey`);
    router.refresh();
  }

  if (step === "celebrate") {
    return (
      <div role="dialog" aria-modal="true" aria-label={`You finished ${title}`} className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-plum px-8 pt-[max(64px,env(safe-area-inset-top))] pb-[max(32px,env(safe-area-inset-bottom))]">
        <WormSlot appearance="finish" width={260} height={260} className="absolute -right-10 bottom-28 opacity-90" />
        <div className="relative mx-auto flex w-full max-w-reading flex-1 flex-col">
          <h1 className="font-brand text-[44px] leading-[50px] text-lime md:text-display-xl">You finished {title}.</h1>
          <div className="mt-auto flex flex-col gap-2">
            <Button block autoFocus className="!bg-lime !text-ink" onClick={() => setStep("question")}>Look back</Button>
            <Button variant="quiet" className="!text-paper" onClick={toJourney}>Skip to your journey</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Final question" className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-surface px-6 pt-[max(48px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex w-full max-w-reading flex-1 flex-col">
        <ThoughtComposer
          lead={
            first ? (
              <div className="mb-6 rounded-block bg-paper p-4">
                <p className="text-label text-plum">Your first Thought · {first.label}</p>
                <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-thought text-ink">&ldquo;{first.body}&rdquo;</p>
              </div>
            ) : null
          }
          prompt={FINAL_QUESTION}
          positionLabel="at the end"
          skipLabel="Skip"
          onSave={async (body, opts) => {
            const res = await saveThought({ userBookId, body, isFinal: true, ...opts });
            if (!res.ok) return res.message;
            toJourney();
            return null;
          }}
          onSkip={toJourney}
        />
      </div>
    </div>
  );
}
