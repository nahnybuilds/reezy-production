"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { MAX_THOUGHT_LENGTH } from "@/lib/reading/thoughts";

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
  onSave: (body: string) => Promise<string | null>;
  onSkip: () => void;
};

/**
 * Figma: Thought field — a margin, not a compose box: white surface, a thin pink margin rule,
 * Newsreader text, no counter or toolbar. Just Me by default (D42); sharing arrives with the shared layer.
 */
export function ThoughtComposer({ prompt, copy, lead, positionLabel, onTagClick, initialBody = "", saveLabel = "Save", skipLabel = "Not now", extraActions, onSave, onSkip }: Props) {
  const [body, setBody] = useState(initialBody);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const fieldId = useId();
  const promptId = useId();
  const empty = body.trim().length === 0;

  function save() {
    if (empty) return;
    setError(null);
    startTransition(async () => {
      const err = await onSave(body);
      if (err) setError(err);
    });
  }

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

      {error && <p role="alert" className="mt-3 text-label text-danger">{error}</p>}

      <div className="mt-auto flex items-center justify-between gap-3 pt-6">
        <span className="flex items-center gap-2 text-label text-ink-muted">
          <span aria-hidden className="relative inline-flex h-6 w-10 rounded-full bg-rule">
            <span className="absolute top-[3px] left-[3px] size-[18px] rounded-full bg-surface shadow-cover-sm" />
          </span>
          Just me
        </span>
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
