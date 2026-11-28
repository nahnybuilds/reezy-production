"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { deleteThought, editThought } from "@/app/actions/reading";
import { setThoughtPrivacy } from "@/app/actions/social";
import { Button } from "@/components/ui/Button";
import { buildMargin, shortDate, thoughtPositionLabel, type ThoughtLike } from "@/lib/reading/thoughts";

/**
 * Your margin (DESIGN §2 Book page, Figma DK2/E1): Thoughts in page order as annotations — page marker
 * in the margin, serif text, muted date, a … menu. Reflection chains are threaded in pink under the
 * original Thought ("· reflecting on p. 84").
 */
type Extras = {
  /** Reply counts for the reader's shared Thoughts (in-app reply visibility, PRODUCT §9). */
  replyCounts?: Record<string, number>;
  /** Links "N replies" to the thread on the book page. */
  olWorkKey?: string;
};

export function MarginList({ thoughts, empty, replyCounts, olWorkKey }: { thoughts: ThoughtLike[]; empty?: React.ReactNode } & Extras) {
  const entries = buildMargin(thoughts);
  if (!entries.length) return <>{empty ?? null}</>;
  return (
    <ol className="flex flex-col">
      {entries.map((e, i) => (
        <li key={e.thought.id} className="flex flex-col">
          <MarginThought thought={e.thought} last={i === entries.length - 1 && !e.reflections.length} replies={replyCounts?.[e.thought.id]} olWorkKey={olWorkKey} />
          {e.reflections.length > 0 && (
            <ol className="ml-[6px] flex flex-col border-l-2 border-pink pl-6">
              {e.reflections.map((r) => (
                <li key={r.thought.id}>
                  <MarginThought thought={r.thought} reflectingOn={r.reflectingOn ? thoughtPositionLabel(r.reflectingOn) : null} last replies={replyCounts?.[r.thought.id]} olWorkKey={olWorkKey} />
                </li>
              ))}
            </ol>
          )}
        </li>
      ))}
    </ol>
  );
}

function MarginThought({ thought, reflectingOn, last, replies, olWorkKey }: { thought: ThoughtLike; reflectingOn?: string | null; last?: boolean; replies?: number; olWorkKey?: string }) {
  const [mode, setMode] = useState<"view" | "menu" | "edit" | "confirm-delete" | "name">("view");
  const [name, setName] = useState("");
  const [draft, setDraft] = useState(thought.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const menuRef = useRef<HTMLDivElement>(null);
  const editId = useId();

  useEffect(() => {
    if (mode !== "menu") return;
    function onDoc(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMode("view");
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMode("view");
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [mode]);

  function run(action: () => Promise<{ ok: boolean; message?: string }>, after: () => void) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) {
        if (res.message?.startsWith("Add a display name")) setMode("name");
        return setError(res.message ?? "Something went wrong. Please try again.");
      }
      after();
    });
  }

  const pos = thought.isFinal ? "the end" : thoughtPositionLabel(thought);

  return (
    <article className="relative flex gap-4 pb-6">
      <span aria-hidden className="relative flex w-3.5 shrink-0 justify-center">
        <span className={`mt-1 size-2.5 rounded-full ${thought.isFinal ? "border-2 border-plum bg-lime" : "bg-plum"}`} />
        {!last && <span className="absolute top-[18px] bottom-0 w-0.5 bg-rule" />}
      </span>
      <div className="min-w-0 flex-1">
        <div ref={menuRef} className="relative flex items-center gap-2 text-label text-ink-muted">
          <span className="text-ink">{pos}</span>
          <span>{shortDate(thought.createdAt)}</span>
          {reflectingOn && <span>· reflecting on {reflectingOn}</span>}
          {thought.privacy === "shared" && <span className="rounded-full bg-paper px-2 py-0.5 text-plum ring-1 ring-rule">Shared</span>}
          {thought.editedAt && <span>· edited</span>}
          <span className="flex-1" />
          <button
            type="button"
            aria-label="Thought options"
            aria-haspopup="menu"
            aria-expanded={mode === "menu"}
            onClick={() => setMode(mode === "menu" ? "view" : "menu")}
            className="-my-2 flex h-9 w-9 items-center justify-center rounded-full hover:bg-rule/60"
          >
            <svg aria-hidden width="18" height="4" viewBox="0 0 18 4"><circle cx="2" cy="2" r="2" fill="currentColor" /><circle cx="9" cy="2" r="2" fill="currentColor" /><circle cx="16" cy="2" r="2" fill="currentColor" /></svg>
          </button>
          {mode === "menu" && (
            <div role="menu" className="absolute top-8 right-0 z-20 w-44 rounded-block border border-rule bg-surface p-1.5 shadow-dialog">
              <button role="menuitem" type="button" onClick={() => { setDraft(thought.body ?? ""); setMode("edit"); }} className="w-full rounded-[10px] px-3 py-2.5 text-left text-body text-ink hover:bg-paper">Edit</button>
              {thought.privacy === "private" ? (
                <button role="menuitem" type="button" disabled={pending} onClick={() => run(() => setThoughtPrivacy(thought.id, "shared"), () => setMode("view"))} className="w-full rounded-[10px] px-3 py-2.5 text-left text-body text-ink hover:bg-paper">Share with readers</button>
              ) : (
                <button role="menuitem" type="button" disabled={pending} onClick={() => run(() => setThoughtPrivacy(thought.id, "private"), () => setMode("view"))} className="w-full rounded-[10px] px-3 py-2.5 text-left text-body text-ink hover:bg-paper">Make it Just me</button>
              )}
              <button role="menuitem" type="button" onClick={() => setMode("confirm-delete")} className="w-full rounded-[10px] px-3 py-2.5 text-left text-body-strong text-danger hover:bg-paper">Delete</button>
            </div>
          )}
        </div>

        {mode === "edit" ? (
          <div className="mt-2 flex flex-col gap-3">
            <label htmlFor={editId} className="sr-only">Edit Thought</label>
            <div className="flex gap-3">
              <span aria-hidden className="w-0.5 shrink-0 rounded-full bg-pink" />
              <textarea
                id={editId}
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                className="w-full resize-y bg-transparent text-thought text-ink caret-plum focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-1">
              <Button size="sm" variant="quiet" onClick={() => { setMode("view"); setError(null); }} disabled={pending}>Cancel</Button>
              <Button size="sm" className="px-5" disabled={pending || !draft.trim()} onClick={() => run(() => editThought(thought.id, draft), () => setMode("view"))}>
                {pending ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-1.5 whitespace-pre-line break-words text-thought text-ink">{thought.body}</p>
        )}

        {thought.privacy === "shared" && olWorkKey && mode === "view" && (
          <Link href={`/book/${olWorkKey}?tab=readers&thread=${thought.id}`} className="mt-1.5 inline-block text-label text-plum underline underline-offset-4">
            {replies ? `${replies} ${replies === 1 ? "reply" : "replies"}` : "Open thread"}
          </Link>
        )}

        {mode === "name" && (
          <form
            className="mt-3 flex flex-col gap-2 rounded-block border border-rule bg-surface p-4"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => setThoughtPrivacy(thought.id, "shared", name), () => setMode("view"));
            }}
          >
            <p className="text-body-strong">Only readers who&rsquo;ve reached {pos} will see this.</p>
            <label className="flex flex-col gap-1.5">
              <span className="text-label text-ink">Your name, as readers will see it</span>
              <input autoFocus value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="h-11 rounded-[12px] border border-rule bg-surface px-3 text-body focus:border-plum focus:outline-none" />
            </label>
            <div className="flex justify-end gap-1">
              <Button size="sm" variant="quiet" type="button" onClick={() => { setMode("view"); setError(null); }}>Cancel</Button>
              <Button size="sm" type="submit" className="px-5" disabled={pending || !name.trim()}>Share</Button>
            </div>
          </form>
        )}

        {mode === "confirm-delete" && (
          <div role="alertdialog" aria-label="Delete this Thought?" className="mt-3 flex flex-col gap-2 rounded-block border border-rule bg-surface p-4">
            <p className="text-body-strong">Delete this Thought?</p>
            <p className="text-label text-ink-muted">This can&rsquo;t be undone.</p>
            <div className="flex justify-end gap-1">
              <Button size="sm" variant="quiet" onClick={() => setMode("view")} disabled={pending}>Keep it</Button>
              <Button size="sm" variant="danger" disabled={pending} onClick={() => run(() => deleteThought(thought.id), () => setMode("view"))}>
                {pending ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </div>
        )}
        {error && <p role="alert" className="mt-2 text-label text-danger">{error}</p>}
      </div>
    </article>
  );
}
