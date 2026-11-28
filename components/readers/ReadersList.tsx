"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { setLike } from "@/app/actions/social";
import { Avatar } from "@/components/ui/Avatar";
import { ThreadSheet } from "./ThreadSheet";

export type ReaderNote = {
  id: string;
  body: string;
  positionLabel: string;
  authorName: string;
  avatarUrl: string | null;
  mine: boolean;
  likeCount: number;
  liked: boolean;
  replyCount: number;
};

type Props = {
  notes: ReaderNote[];
  /** Reading: the bookmark at the reader's page and a count of Thoughts ahead (D45). Finished: no boundary. */
  boundary: { hereLabel: string; ahead: number } | null;
};

/**
 * Readers as marginalia (DESIGN §9.11, Figma G1 / DK3): shared Thoughts up to your page on a page spine,
 * each signed, with like · replies · reply. Then the spoiler bookmark: "14 more Thoughts ahead. Keep reading."
 */
export function ReadersList({ notes, boundary }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const [thread, setThread] = useState<string | null>(params.get("thread"));

  function open(id: string | null) {
    setThread(id);
    const q = new URLSearchParams(params.toString());
    if (id) q.set("thread", id);
    else q.delete("thread");
    q.set("tab", "readers");
    router.replace(`?${q.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-col">
      <p className="mb-4 text-label text-ink-muted">Shared Thoughts up to your page, in page order.</p>
      {notes.length === 0 && (
        <p className="pb-6 text-body text-ink-muted">{boundary ? "No one has shared a Thought up to your page yet." : "No shared Thoughts yet."}</p>
      )}
      <ol className="flex flex-col">
        {notes.map((n) => (
          <li key={n.id}>
            <Note note={n} onOpen={() => open(n.id)} />
          </li>
        ))}
      </ol>

      {boundary && (
        <div className="mt-2 flex flex-col" aria-label="Spoiler boundary">
          <div className="flex items-center gap-3">
            <span className="w-10 text-right text-label text-ink">{boundary.hereLabel}</span>
            <svg aria-hidden width="12" height="22" viewBox="0 0 12 22" className="shrink-0 text-lime"><path d="M0 0h12v22l-6-5-6 5z" fill="currentColor" stroke="#660045" strokeWidth="1.5" /></svg>
            <span className="text-body-strong text-ink">You&rsquo;re here</span>
          </div>
          {boundary.ahead > 0 && (
            <div className="flex gap-3">
              <span className="w-10" />
              <span aria-hidden className="ml-[5px] w-0.5 border-l-2 border-dashed border-rule" />
              <div className="flex flex-col gap-1 py-3 pl-3">
                <p className="text-body text-ink">
                  {boundary.ahead} more {boundary.ahead === 1 ? "Thought" : "Thoughts"} ahead. Keep reading.
                </p>
                <p className="text-label text-ink-muted">They appear here as you reach their pages. Nothing past {boundary.hereLabel} is shown.</p>
              </div>
            </div>
          )}
        </div>
      )}

      {thread && <ThreadSheet thoughtId={thread} onClose={() => open(null)} />}
    </div>
  );
}

function Note({ note, onOpen }: { note: ReaderNote; onOpen: () => void }) {
  const [liked, setLiked] = useState(note.liked);
  const [count, setCount] = useState(note.likeCount);
  const [pending, startTransition] = useTransition();

  function toggleLike() {
    const next = !liked;
    setLiked(next);
    setCount((c) => c + (next ? 1 : -1));
    startTransition(async () => {
      const res = await setLike(note.id, next);
      if (!res.ok) {
        setLiked(!next);
        setCount((c) => c + (next ? -1 : 1));
      }
    });
  }

  return (
    <article className="flex gap-3 pb-6">
      <span className="w-10 shrink-0 pt-0.5 text-right text-label text-ink-muted">{note.positionLabel}</span>
      <span aria-hidden className="relative flex w-3 shrink-0 justify-center">
        <span className="mt-1.5 size-2 rounded-full bg-plum" />
        <span className="absolute top-[18px] bottom-0 w-0.5 bg-rule" />
      </span>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} className="text-left">
          <p className="line-clamp-6 whitespace-pre-line break-words text-thought text-ink">{note.body}</p>
        </button>
        <p className="mt-2 flex items-center gap-1.5 text-label text-ink-muted">
          <span aria-hidden>—</span>
          <Avatar name={note.authorName} url={note.avatarUrl} size={16} />
          <span>{note.authorName}{note.mine ? " (you)" : ""}</span>
        </p>
        <div className="mt-2 flex items-center gap-4 text-label text-ink-muted">
          <button type="button" aria-pressed={liked} aria-label={liked ? "Unlike" : "Like"} onClick={toggleLike} disabled={pending || note.mine} className="flex min-h-9 items-center gap-1.5 disabled:opacity-70">
            <svg aria-hidden width="14" height="12" viewBox="0 0 14 12" className={liked ? "text-plum" : "text-ink-muted"}>
              <path d="M7 11.2 1.6 6A3.2 3.2 0 0 1 7 2.1 3.2 3.2 0 0 1 12.4 6z" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" />
            </svg>
            {count > 0 && <span>{count}</span>}
          </button>
          <button type="button" onClick={onOpen} className="min-h-9">
            {note.replyCount > 0 ? `${note.replyCount} ${note.replyCount === 1 ? "reply" : "replies"}` : "Reply"}
          </button>
        </div>
      </div>
    </article>
  );
}
