"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useState, useTransition } from "react";
import { addReply, deleteReply, getThread, report, setLike, type Thread } from "@/app/actions/social";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";

/**
 * The thread (DESIGN §4 Sharing and replies, Figma G2–G5 / DK3): the Thought, like, replies, a reply
 * composer that keeps replies to that point ("Keep it to p. 97, no spoilers past this point.", D26),
 * and … menus to report others' content or delete your own reply.
 */
export function ThreadSheet({ thoughtId, onClose }: { thoughtId: string; onClose: () => void }) {
  const [thread, setThread] = useState<Thread | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [name, setName] = useState("");
  const [needName, setNeedName] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const replyId = useId();

  const load = useCallback(async () => {
    const res = await getThread(thoughtId);
    if (res.ok) setThread(res.thread);
    else setLoadError(res.message);
  }, [thoughtId]);

  useEffect(() => {
    let live = true;
    getThread(thoughtId).then((res) => {
      if (!live) return;
      if (res.ok) setThread(res.thread);
      else setLoadError(res.message);
    });
    return () => {
      live = false;
    };
  }, [thoughtId]);

  function close() {
    onClose();
    router.refresh();
  }

  function send() {
    if (!body.trim()) return;
    setError(null);
    startTransition(async () => {
      const res = await addReply(thoughtId, body, needName ? name : null);
      if (!res.ok) {
        if (res.message.startsWith("Add a display name")) setNeedName(true);
        return setError(res.message);
      }
      setBody("");
      setNeedName(false);
      await load();
    });
  }

  function like() {
    if (!thread || thread.mine) return;
    const next = !thread.liked;
    setThread({ ...thread, liked: next, likeCount: thread.likeCount + (next ? 1 : -1) });
    startTransition(async () => {
      const res = await setLike(thoughtId, next);
      if (!res.ok) await load();
    });
  }

  return (
    <Sheet open label={thread ? `Thread at ${thread.positionLabel}` : "Thread"} onClose={close} tall>
      {!thread && !loadError && <p className="text-body text-ink-muted">Loading…</p>}
      {loadError && <p className="text-body text-ink-muted">{loadError}</p>}
      {thread && (
        <div className="flex flex-1 flex-col">
          <h2 className="text-title">Thread at {thread.positionLabel}</h2>

          <article className="mt-5 flex flex-col gap-3 border-b border-rule pb-5">
            <div className="flex items-center gap-2 text-label text-ink-muted">
              <Avatar name={thread.authorName} url={thread.avatarUrl} size={24} />
              <span className="text-ink">{thread.authorName}{thread.mine ? " (you)" : ""}</span>
              <span>{thread.positionLabel}</span>
              <span className="flex-1" />
              {!thread.mine && <ReportMenu label="Report this Thought" onReport={() => report("thought", thread.thoughtId)} onDone={setNotice} />}
            </div>
            <p className="whitespace-pre-line break-words text-thought text-ink">{thread.body}</p>
            <div className="flex items-center gap-4 text-label text-ink-muted">
              <button type="button" aria-pressed={thread.liked} onClick={like} disabled={thread.mine || pending} className="flex min-h-9 items-center gap-1.5 disabled:opacity-70">
                <svg aria-hidden width="16" height="14" viewBox="0 0 14 12" className={thread.liked ? "text-plum" : ""}>
                  <path d="M7 11.2 1.6 6A3.2 3.2 0 0 1 7 2.1 3.2 3.2 0 0 1 12.4 6z" fill={thread.liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" />
                </svg>
                {thread.likeCount > 0 ? thread.likeCount : thread.mine ? "" : "Like"}
              </button>
              <span>{thread.replies.length} {thread.replies.length === 1 ? "reply" : "replies"}</span>
            </div>
          </article>

          {notice && <p role="status" className="mt-3 text-label text-ink-muted">{notice}</p>}

          <ol className="flex flex-col gap-4 py-5 pl-4">
            {thread.replies.map((r) => (
              <li key={r.id} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-label text-ink-muted">
                  <Avatar name={r.authorName} url={r.avatarUrl} size={20} />
                  <span className="text-ink">{r.authorName}{r.mine ? " (you)" : ""}</span>
                  <span className="flex-1" />
                  {r.mine ? (
                    <button
                      type="button"
                      className="min-h-9 px-2 text-danger"
                      onClick={() =>
                        startTransition(async () => {
                          const res = await deleteReply(r.id);
                          if (res.ok) await load();
                          else setError(res.message);
                        })
                      }
                    >
                      Delete
                    </button>
                  ) : (
                    <ReportMenu label="Report this reply" onReport={() => report("reply", r.id)} onDone={setNotice} />
                  )}
                </div>
                <p className="whitespace-pre-line break-words text-body text-ink">{r.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-auto flex flex-col gap-2 border-t border-rule pt-4">
            <p className="text-label text-ink-muted">Replies stay at {thread.positionLabel}. Keep it to {thread.positionLabel}, no spoilers past this point.</p>
            {needName && (
              <input
                aria-label="Your name, as readers will see it"
                placeholder="Your name, as readers will see it"
                value={name}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
                className="h-11 rounded-[12px] border border-rule bg-surface px-3 text-body focus:border-plum focus:outline-none"
              />
            )}
            <div className="flex items-end gap-2">
              <label htmlFor={replyId} className="sr-only">Reply</label>
              <textarea
                id={replyId}
                value={body}
                maxLength={2000}
                rows={2}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Reply…"
                className="min-h-13 w-full resize-none rounded-block border border-rule bg-surface px-4 py-3 text-body focus:border-plum focus:outline-none focus:ring-2 focus:ring-plum"
              />
              <Button size="md" className="px-5" onClick={send} disabled={pending || !body.trim()}>{pending ? "…" : "Reply"}</Button>
            </div>
            {error && <p role="alert" className="text-label text-danger">{error}</p>}
          </div>
        </div>
      )}
    </Sheet>
  );
}

function ReportMenu({ label, onReport, onDone }: { label: string; onReport: () => Promise<{ ok: boolean }>; onDone: (msg: string) => void }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, startTransition] = useTransition();
  if (confirm) {
    return (
      <span className="flex items-center gap-1">
        <button
          type="button"
          className="min-h-9 px-2 font-semibold text-danger"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await onReport();
              setConfirm(false);
              onDone(res.ok ? "Thanks. We'll take a look." : "Couldn't send the report. Please try again.");
            })
          }
        >
          Report
        </button>
        <button type="button" className="min-h-9 px-2" onClick={() => setConfirm(false)}>Cancel</button>
      </span>
    );
  }
  return (
    <button type="button" aria-label={label} onClick={() => setConfirm(true)} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-rule/60">
      <svg aria-hidden width="18" height="4" viewBox="0 0 18 4"><circle cx="2" cy="2" r="2" fill="currentColor" /><circle cx="9" cy="2" r="2" fill="currentColor" /><circle cx="16" cy="2" r="2" fill="currentColor" /></svg>
    </button>
  );
}
