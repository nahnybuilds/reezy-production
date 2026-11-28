"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckInSheet, type CheckInBook } from "@/components/checkin/CheckInSheet";
import { Button } from "@/components/ui/Button";

/** Log progress (the one big button) · Leave a Thought (quieter) — DESIGN §2 Today. */
export function TodayActions({ book, olWorkKey }: { book: CheckInBook; olWorkKey: string }) {
  const [sheet, setSheet] = useState<null | "progress" | "thought">(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="mt-6 flex flex-col items-center gap-1">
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
