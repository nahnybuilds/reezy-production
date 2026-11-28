"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { sharingInfo } from "@/app/actions/social";
import { Button } from "@/components/ui/Button";
import { MAX_THOUGHT_LENGTH } from "@/lib/reading/thoughts";

export type SaveOptions = { privacy: "private" | "shared"; displayName: string | null };

type Props = {
  /** "What's on your mind?" (D38), or the final question at 100% (D28). */
  prompt: string;
  copy?: string;
  /** Shown above the prompt, e.g. the resurfaced note in a reflection. */
  lead?: ReactNode;
  /** "at p. 156" — tapping it returns to step 1 when `onTagClick` is given (DESIGN §3). */
  positionLabel: string;
  onTagClick?: () => void;
  initialBody?: string;
  saveLabel?: string;
  skipLabel?: string;
  /** Extra quiet actions next to skip (e.g. "Write something new instead"). */
  extraActions?: ReactNode;
  /** Return an error message, or null when saved. */
  onSave: (body: string, opts: SaveOptions) => Promise<string | null>;
  onSkip: () => void;
};

/**
 * Figma: Thought field — a margin, not a compose box: white surface, a thin pink margin rule,
 * Newsreader text, no counter or toolbar. Just Me by default (D42); one small toggle shares with readers.
 * The first time, Reezy explains who can see it and asks for a display name if there is none (D41).
 */
export function ThoughtComposer({ prompt, copy, lead, positionLabel, onTagClick, initialBody = "", saveLabel = "Save", skipLabel = "Not now", extraActions, onSave, onSkip }: Props) {
  const [body, setBody] = useState(initialBody);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [shared, setShared] = useState(false);
  const [info, setInfo] = useState<{ displayName: string | null; hasShared: boolean } | null>(null);
  const [name, setName] = useState("");
  const fieldId = useId();
  const nameId = useId();
  const promptId = useId();
  const empty = body.trim().length === 0;

  const needsName = shared && info !== null && !info.displayName;

  function toggleShare() {
    const next = !shared;
    setShared(next);
    if (next && !info) {
      startTransition(async () => {
        setInfo(await sharingInfo());
      });
    }
  }

  function save() {
    if (empty) return;
    if (needsName && !name.trim()) return setError("Add a display name so readers know who wrote this.");
    setError(null);
    startTransition(async () => {
      const err = await onSave(body, { privacy: shared ? "shared" : "private", displayName: needsName ? name : null });
      if (err) setError(err);
    });
  }

  // "Share with readers at p. 156" (DESIGN §3) — the label drops the leading "at" from positionLabel.
  const where = positionLabel.replace(/^at /, "");

  return (
    <div className="flex flex-1 flex-col">
      {lead}
      <h2 id={promptId} className="text-title">{prompt}</h2>
      {copy && <p className="mt-1.5 text-body text-ink-muted">{copy}</p>}

      <div className="mt-5 flex gap-4">
        <span aria-hidden className="w-0.5 shrink-0 rounded-full bg-pink" />
        <textarea
          id={fieldId}
          data-autofocus
          aria-labelledby={promptId}
          value={body}
          maxLength={MAX_THOUGHT_LENGTH}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
          }}
          placeholder="Start writing…"
          rows={4}
          className="min-h-28 w-full resize-none bg-transparent text-thought text-ink caret-plum placeholder:text-ink-muted focus:outline-none"
        />
      </div>

      <div className="mt-3">
        {onTagClick ? (
          <button type="button" onClick={onTagClick} className="text-label text-ink-muted underline decoration-rule underline-offset-4">
            {positionLabel}
          </button>
        ) : (
          <span className="text-label text-ink-muted">{positionLabel}</span>
        )}
      </div>

      {shared && info && !info.hasShared && (
        <div className="mt-4 flex flex-col gap-2 rounded-block border border-rule bg-paper p-4">
          <p className="text-body-strong">Only readers who&rsquo;ve reached {where} will see this.</p>
          <p className="text-label text-ink-muted">They can like it and reply. You can make it Just me again any time.</p>
          {needsName && (
            <label htmlFor={nameId} className="mt-1 flex flex-col gap-1.5">
              <span className="text-label text-ink">Your name, as readers will see it</span>
              <input
                id={nameId}
                value={name}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                className="h-11 rounded-[12px] border border-rule bg-surface px-3 text-body focus:border-plum focus:outline-none focus:ring-2 focus:ring-plum"
              />
            </label>
          )}
        </div>
      )}
      {shared && info && info.hasShared && needsName && (
        <label htmlFor={nameId} className="mt-4 flex flex-col gap-1.5">
          <span className="text-label text-ink">Your name, as readers will see it</span>
          <input id={nameId} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="h-11 rounded-[12px] border border-rule bg-surface px-3 text-body focus:border-plum focus:outline-none" />
        </label>
      )}

      {error && <p role="alert" className="mt-3 text-label text-danger">{error}</p>}

      <div className="mt-auto flex items-center justify-between gap-3 pt-6">
        <button
          type="button"
          role="switch"
          aria-checked={shared}
          onClick={toggleShare}
          className="flex min-h-11 items-center gap-2 text-label text-ink"
        >
          <span aria-hidden className={`relative inline-flex h-6 w-10 rounded-full transition-colors ${shared ? "bg-plum" : "bg-rule"}`}>
            <span className={`absolute top-[3px] size-[18px] rounded-full bg-surface shadow-cover-sm transition-all ${shared ? "left-[19px]" : "left-[3px]"}`} />
          </span>
          <span className="flex flex-col items-start leading-tight">
            <span>{shared ? `Shared with readers at ${where}` : `Share with readers at ${where}`}</span>
            <span className="text-ink-muted">{shared ? "Readers who've reached this point can see it" : "Off: just me"}</span>
          </span>
        </button>
        <span className="flex items-center gap-1">
          {extraActions}
          <Button type="button" variant="quiet" size="sm" onClick={onSkip} disabled={pending}>{skipLabel}</Button>
          <Button type="button" size="sm" onClick={save} disabled={empty || pending} className="px-5">
            {pending ? "Saving…" : saveLabel}
          </Button>
        </span>
      </div>
    </div>
  );
}
