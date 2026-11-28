"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { saveWantToRead } from "@/app/actions/books";
import { moveToWantToRead, removeFromLibrary, updateCopyPageCount } from "@/app/actions/reading";
import { CheckInSheet } from "@/components/checkin/CheckInSheet";
import { WhereAreYou } from "@/components/onboarding/WhereAreYou";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { parseWholeNumber, type Unit } from "@/lib/reading/position";

export type BookUserState = {
  userBookId: string;
  status: "want_to_read" | "reading" | "finished";
  unit: Unit;
  page: number | null;
  pct: number;
  copyPageCount: number | null;
};

type Book = { olWorkKey: string; title: string; authors: string[]; coverId: number | null; pageCountMedian: number | null };

/**
 * The book page's primary action depends on the reader's status (DESIGN §2):
 * not in library → Start reading (+ Want to read) · Want to Read → Start reading · Reading → Log progress.
 * Rare actions live in the … menu: change status, remove from library, edit copy page count.
 */
export function BookActions({ book, state }: { book: Book; state: BookUserState | null }) {
  const [open, setOpen] = useState<null | "start" | "progress" | "thought">(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function wantToRead() {
    setError(null);
    startTransition(async () => {
      const res = await saveWantToRead(book.olWorkKey);
      if (!res.ok) return setError(res.message);
      router.refresh();
    });
  }

  const checkInBook = state && {
    userBookId: state.userBookId,
    olWorkKey: book.olWorkKey,
    title: book.title,
    authors: book.authors,
    coverId: book.coverId,
    unit: state.unit,
    page: state.page,
    pct: state.pct,
    copyPageCount: state.copyPageCount,
    status: state.status,
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 flex-col gap-1">
          {!state && (
            <>
              <Button block onClick={() => setOpen("start")} disabled={pending}>Start reading</Button>
              <Button block variant="secondary" onClick={wantToRead} disabled={pending}>{pending ? "Saving…" : "Want to read"}</Button>
            </>
          )}
          {state?.status === "want_to_read" && <Button block onClick={() => setOpen("start")}>Start reading</Button>}
          {state?.status === "reading" && (
            <>
              <Button block onClick={() => setOpen("progress")}>Log progress</Button>
              <Button variant="quiet" onClick={() => setOpen("thought")}>Leave a Thought</Button>
            </>
          )}
          {state?.status === "finished" && (
            <>
              <Link href={`/book/${book.olWorkKey}?view=journey`} className="inline-flex h-13 w-full items-center justify-center rounded-full bg-plum px-7 text-body-strong text-paper">
                Your journey
              </Link>
              <Button variant="quiet" onClick={() => setOpen("progress")}>Correct your progress</Button>
            </>
          )}
        </div>
        {state && <BookMenu state={state} title={book.title} />}
      </div>
      {error && <p role="alert" className="text-label text-danger">{error}</p>}

      {open === "start" && (
        <Sheet open label={`Start reading ${book.title}`} onClose={() => setOpen(null)}>
          <WhereAreYou
            book={{ olWorkKey: book.olWorkKey, title: book.title, copyPageCount: state ? state.copyPageCount : book.pageCountMedian }}
            onDone={() => {
              setOpen(null);
              router.refresh();
            }}
          />
        </Sheet>
      )}
      {(open === "progress" || open === "thought") && checkInBook && (
        <CheckInSheet key={open} open book={checkInBook} start={open} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}

function BookMenu({ state, title }: { state: BookUserState; title: string }) {
  const [mode, setMode] = useState<"closed" | "menu" | "pages" | "remove">("closed");
  const [pages, setPages] = useState(state.copyPageCount ? String(state.copyPageCount) : "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const pagesId = useId();
  const router = useRouter();

  useEffect(() => {
    if (mode !== "menu") return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setMode("closed");
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMode("closed");
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [mode]);

  function run(action: () => Promise<{ ok: boolean; message?: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) return setError(res.message ?? "Something went wrong. Please try again.");
      setMode("closed");
      after?.();
      router.refresh();
    });
  }

  const item = "w-full rounded-[10px] px-3 py-2.5 text-left text-body text-ink hover:bg-paper";

  return (
    <div ref={ref} className="relative self-start">
      <button
        type="button"
        aria-label="More actions for this book"
        aria-haspopup="menu"
        aria-expanded={mode === "menu"}
        onClick={() => setMode(mode === "menu" ? "closed" : "menu")}
        className="flex h-13 w-11 items-center justify-center rounded-full text-ink-muted hover:bg-rule/60"
      >
        <svg aria-hidden width="18" height="4" viewBox="0 0 18 4"><circle cx="2" cy="2" r="2" fill="currentColor" /><circle cx="9" cy="2" r="2" fill="currentColor" /><circle cx="16" cy="2" r="2" fill="currentColor" /></svg>
      </button>
      {mode === "menu" && (
        <div role="menu" className="absolute top-12 right-0 z-20 w-60 rounded-block border border-rule bg-surface p-1.5 shadow-dialog">
          {state.status === "reading" && (
            <button role="menuitem" type="button" className={item} disabled={pending} onClick={() => run(() => moveToWantToRead(state.userBookId))}>
              Move to Want to Read
            </button>
          )}
          {state.status !== "want_to_read" && (
            <button role="menuitem" type="button" className={item} onClick={() => setMode("pages")}>Edit your copy&rsquo;s page count</button>
          )}
          <button role="menuitem" type="button" className={`${item} !text-danger font-semibold`} onClick={() => setMode("remove")}>Remove from library</button>
        </div>
      )}

      {mode === "pages" && (
        <Sheet open label="Edit your copy's page count" onClose={() => setMode("closed")}>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const n = parseWholeNumber(pages);
              if (n === null || n < 1) return setError("Enter your copy's page count.");
              run(() => updateCopyPageCount(state.userBookId, n));
            }}
          >
            <label htmlFor={pagesId} className="text-title">How many pages is your copy?</label>
            <span className="flex w-fit items-baseline gap-1.5 border-b-2 border-plum pb-1">
              <input
                id={pagesId}
                data-autofocus
                inputMode="numeric"
                autoComplete="off"
                value={pages}
                onChange={(e) => setPages(e.target.value.replace(/[^\d]/g, ""))}
                className="bg-transparent text-numeral text-ink caret-plum focus:outline-none"
                style={{ width: `${Math.max(2, pages.length) + 0.4}ch` }}
              />
              <span className="text-body text-ink-muted">pages</span>
            </span>
            <p className="text-label text-ink-muted">Your progress is recalculated for your copy. Your Thoughts keep their place.</p>
            {error && <p role="alert" className="text-label text-danger">{error}</p>}
            <Button type="submit" block disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
          </form>
        </Sheet>
      )}

      {mode === "remove" && (
        <Sheet open label={`Remove ${title} from your library?`} onClose={() => setMode("closed")}>
          <div className="flex flex-col gap-3">
            <h2 className="text-title">Remove {title} from your library?</h2>
            <p className="text-body text-ink-muted">Your progress for this book is cleared. Your Thoughts stay, and you&rsquo;ll still find them in You.</p>
            {error && <p role="alert" className="text-label text-danger">{error}</p>}
            <div className="mt-2 flex justify-end gap-1">
              <Button variant="quiet" size="sm" onClick={() => setMode("closed")} disabled={pending}>Keep it</Button>
              <Button variant="danger" size="sm" disabled={pending} onClick={() => run(() => removeFromLibrary(state.userBookId))}>
                {pending ? "Removing…" : "Remove"}
              </Button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
