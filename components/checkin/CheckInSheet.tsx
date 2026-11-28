"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { logProgress, respondToReflection, saveThought, type SavedPosition } from "@/app/actions/reading";
import { FinishMoment } from "@/components/finish/FinishMoment";
import { ThoughtComposer, type SaveOptions } from "@/components/thoughts/ThoughtComposer";
import { Button } from "@/components/ui/Button";
import { Cover } from "@/components/ui/Cover";
import { Sheet } from "@/components/ui/Sheet";
import { formatPosition, parsePercent, parseWholeNumber, PROGRESS_ERROR_COPY, validateProgress, type Unit } from "@/lib/reading/position";
import type { ReflectionPrompt } from "@/lib/reading/reflection-server";
import { PinnedNote, ReflectionStep } from "./ReflectionStep";

export type CheckInBook = {
  userBookId: string;
  olWorkKey: string;
  title: string;
  authors: string[];
  coverId: number | null;
  unit: Unit;
  page: number | null;
  pct: number;
  copyPageCount: number | null;
  status: "reading" | "finished" | "want_to_read";
};

type Step = "progress" | "thought" | "reflection" | "respond" | "finish";

type Props = {
  book: CheckInBook;
  open: boolean;
  /** "thought" = Leave a Thought (step 2 directly, DESIGN §3); "reflection" = Respond from the waiting card. */
  start: "progress" | "thought" | "reflection";
  /** The waiting reflection, when opened from Today's card (D37). */
  reflection?: ReflectionPrompt | null;
  onClose: (saved?: "progress" | "thought") => void;
};

/**
 * The check-in sheet (DESIGN §3): one sheet, two steps. Step 1 "Where are you?", step 2 one prompt.
 * When a reflection is due it is step 2's primary prompt (D37); finishing opens the full-screen moment.
 */
export function CheckInSheet({ book: bookProp, open, start, reflection: initialReflection = null, onClose }: Props) {
  // Snapshot the book this sheet was opened for. If the page behind it re-renders (e.g. Today switches to
  // another Reading book after this one is finished), every step — celebration, final reflection, journey —
  // stays tied to the original book.
  const [book] = useState(bookProp);
  const [step, setStep] = useState<Step>(start);
  const [pos, setPos] = useState<SavedPosition>({ status: book.status, pct: book.pct, page: book.page, unit: book.unit, copyPageCount: book.copyPageCount });
  const [justSaved, setJustSaved] = useState(false);
  const [reflection, setReflection] = useState<ReflectionPrompt | null>(initialReflection);
  const [first, setFirst] = useState<{ label: string; body: string } | null>(null);
  const router = useRouter();

  const label = formatPosition({ unit: pos.unit, page: pos.page, pct: pos.pct, copyPageCount: pos.copyPageCount }).primary;

  function close(saved?: "progress" | "thought") {
    onClose(saved ?? (justSaved ? "progress" : undefined));
    router.refresh();
  }

  async function onSaveThought(body: string, opts: SaveOptions) {
    const res = await saveThought({ userBookId: book.userBookId, body, ...opts });
    if (!res.ok) return res.message;
    close("thought");
    return null;
  }

  async function onRespond(body: string, opts: SaveOptions) {
    if (!reflection) return "Something went wrong. Please try again.";
    const res = await respondToReflection({ eventId: reflection.eventId, userBookId: book.userBookId, body, ...opts });
    if (!res.ok) return res.message;
    close("thought");
    return null;
  }

  if (step === "finish") {
    return <FinishMoment userBookId={book.userBookId} olWorkKey={book.olWorkKey} title={book.title} first={first} />;
  }

  const pink = step === "reflection";

  return (
    <Sheet
      open={open}
      onClose={() => close()}
      label={step === "progress" ? `Log progress in ${book.title}` : step === "reflection" ? "Reezy remembers" : `Leave a Thought on ${book.title}`}
      tall={step !== "progress"}
      tone={pink ? "pink" : "surface"}
    >
      <div className="flex items-center gap-3">
        <Cover title={book.title} author={book.authors[0]} coverId={book.coverId} width={28} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-strong">{book.title}</span>
          {book.authors[0] && <span className={`truncate text-label ${pink ? "text-ink" : "text-ink-muted"}`}>{book.authors[0]}</span>}
        </span>
      </div>

      {justSaved && step !== "progress" && step !== "respond" && (
        <p className="mt-5 inline-flex w-fit rounded-full bg-lime px-3 py-[5px] text-label text-ink">{label} saved</p>
      )}

      <div className="mt-5 flex flex-1 flex-col">
        {step === "progress" && (
          <ProgressStep
            book={book}
            pos={pos}
            onSaved={(p, r, f) => {
              setPos(p);
              setJustSaved(true);
              setReflection(r);
              setFirst(f);
              setStep(p.status === "finished" ? "finish" : r ? "reflection" : "thought");
            }}
          />
        )}

        {step === "reflection" && reflection && (
          <ReflectionStep r={reflection} onRespond={() => setStep("respond")} onNewInstead={() => setStep("thought")} onDone={() => close()} />
        )}

        {step === "respond" && reflection && (
          <ThoughtComposer
            lead={<div className="mb-6"><PinnedNote r={reflection} compact /></div>}
            prompt="Still feel that way?"
            positionLabel={`at ${reflection.nowLabel}`}
            onSave={onRespond}
            onSkip={() => setStep("reflection")}
            skipLabel="Back"
          />
        )}

        {step === "thought" && (
          <ThoughtComposer
            prompt="What's on your mind?"
            copy="Capture something you want to remember from this point in the book."
            positionLabel={`at ${label}`}
            onTagClick={justSaved ? undefined : () => setStep("progress")}
            onSave={onSaveThought}
            onSkip={() => close()}
          />
        )}
      </div>
    </Sheet>
  );
}

/** Step 1: one number, pre-filled with the last position; page/% toggle; copy page count inline when unknown. */
function ProgressStep({ book, pos, onSaved }: { book: CheckInBook; pos: SavedPosition; onSaved: (p: SavedPosition, r: ReflectionPrompt | null, first: { label: string; body: string } | null) => void }) {
  const [unit, setUnit] = useState<Unit>(pos.unit);
  const [value, setValue] = useState(() => (pos.unit === "page" && pos.page !== null ? String(pos.page) : pos.unit === "percent" ? String(Math.round(pos.pct)) : ""));
  const [copyPages, setCopyPages] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const numId = useId();
  const pagesId = useId();
  const askCopyPages = unit === "page" && pos.copyPageCount === null;

  function submit(next: { unit: Unit; value: number; copyPageCount: number | null }) {
    setError(null);
    const invalid = validateProgress({ unit: next.unit, value: next.value, copyPageCount: next.unit === "page" ? next.copyPageCount ?? pos.copyPageCount : null });
    if (invalid) return setError(PROGRESS_ERROR_COPY[invalid]);
    startTransition(async () => {
      const res = await logProgress({ userBookId: book.userBookId, ...next });
      if (!res.ok) return setError(res.message);
      onSaved(res.position, res.reflection, res.firstThought);
    });
  }

  function onSave(e: React.FormEvent) {
    e.preventDefault();
    const v = unit === "page" ? parseWholeNumber(value) : parsePercent(value);
    if (v === null) return setError(PROGRESS_ERROR_COPY.enter_a_number);
    const pages = askCopyPages ? parseWholeNumber(copyPages) : null;
    if (askCopyPages && pages === null) return setError(PROGRESS_ERROR_COPY.copy_pages_needed);
    submit({ unit, value: v, copyPageCount: pages });
  }

  const lastTime = formatPosition({ unit: pos.unit, page: pos.page, pct: pos.pct, copyPageCount: pos.copyPageCount }).primary;

  return (
    <form onSubmit={onSave} noValidate className="flex flex-col gap-[18px]">
      <h2 className="text-title">Where are you?</h2>
      <div className="flex items-end justify-between gap-3">
        <label htmlFor={numId} className="flex items-baseline gap-1.5 border-b-2 border-rule pb-1.5 focus-within:border-plum">
          <span className="sr-only">{unit === "page" ? "Page you're on" : "Percent through the book"}</span>
          {unit === "page" && <span aria-hidden className="text-title text-ink-muted">p.</span>}
          <input
            id={numId}
            data-autofocus
            inputMode={unit === "page" ? "numeric" : "decimal"}
            enterKeyHint="done"
            autoComplete="off"
            value={value}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setValue(e.target.value.replace(unit === "page" ? /[^\d]/g : /[^\d.]/g, ""))}
            placeholder="0"
            className="bg-transparent text-numeral text-ink caret-plum placeholder:text-rule focus:outline-none"
            style={{ width: `${Math.max(2, value.length) + 0.4}ch` }}
          />
          {unit === "percent" && <span aria-hidden className="text-title text-ink-muted">%</span>}
          {unit === "page" && pos.copyPageCount !== null && <span className="text-body text-ink-muted">of {pos.copyPageCount}</span>}
        </label>
        <div role="group" aria-label="Progress unit" className="flex shrink-0 rounded-full bg-rule p-[3px]">
          {(["page", "percent"] as const).map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={unit === u}
              onClick={() => {
                if (u === unit) return;
                setUnit(u);
                setValue("");
                setError(null);
              }}
              className={`min-h-8 rounded-full px-3.5 text-label ${unit === u ? "bg-surface text-ink" : "text-ink-muted"}`}
            >
              {u === "page" ? "page" : "%"}
            </button>
          ))}
        </div>
      </div>

      {askCopyPages && (
        <div className="flex flex-col gap-2.5 rounded-block border border-rule bg-paper p-4">
          <label htmlFor={pagesId} className="text-body-strong">How many pages is your copy?</label>
          <span className="flex items-baseline gap-1.5 border-b-2 border-plum pb-1 w-fit">
            <input
              id={pagesId}
              inputMode="numeric"
              autoComplete="off"
              value={copyPages}
              onChange={(e) => setCopyPages(e.target.value.replace(/[^\d]/g, ""))}
              placeholder="0"
              className="bg-transparent text-title text-ink caret-plum placeholder:text-rule focus:outline-none"
              style={{ width: `${Math.max(2, copyPages.length) + 0.4}ch` }}
            />
          </span>
          <p className="text-label text-ink-muted">We&rsquo;ll only ask once. Or switch to %.</p>
        </div>
      )}

      <p className="text-label text-ink-muted">Last time {lastTime}</p>
      {error && <p role="alert" className="text-label text-danger">{error}</p>}

      <Button type="submit" block disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
      <div className="flex justify-center">
        <Button type="button" variant="quiet" size="sm" disabled={pending} onClick={() =>
            submit(pos.copyPageCount !== null ? { unit: "page", value: pos.copyPageCount, copyPageCount: null } : { unit: "percent", value: 100, copyPageCount: null })
          }>
          I finished it
        </Button>
      </div>
    </form>
  );
}
