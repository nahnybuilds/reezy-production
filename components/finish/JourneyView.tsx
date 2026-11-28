import Link from "next/link";
import { WormSlot } from "@/components/brand/WormSlot";
import { MarginList } from "@/components/thoughts/MarginList";
import { Cover } from "@/components/ui/Cover";
import { FINAL_QUESTION, shortDate, type ThoughtLike } from "@/lib/reading/thoughts";

/**
 * Your journey (DESIGN §4, Figma F1): the same margin as a vertical rail from start to finish — a keepsake,
 * not stats. The final reflection sits at the end in a quiet box under the final question; the lime dot ends it.
 */
export function JourneyView({ olWorkKey, title, author, coverId, startedAt, finishedAt, thoughts }: {
  olWorkKey: string;
  title: string;
  author: string | null;
  coverId: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  thoughts: ThoughtLike[];
}) {
  const finals = thoughts.filter((t) => t.isFinal);
  const final = finals[finals.length - 1] ?? null;
  const margin = thoughts.filter((t) => !t.isFinal);

  return (
    <div className="flex flex-col gap-8">
      <Link href={`/book/${olWorkKey}`} className="text-label text-plum underline underline-offset-4">← {title}</Link>
      <header className="flex items-center gap-4">
        <Cover title={title} author={author ?? undefined} coverId={coverId} width={56} />
        <span className="flex min-w-0 flex-col">
          <span className="text-label text-plum">Your journey</span>
          <h1 className="text-heading">{title}</h1>
          {author && <span className="font-reader text-[17px] italic text-ink-muted">by {author}</span>}
        </span>
      </header>

      <ol className="flex flex-col">
        <li className="flex gap-4 pb-6">
          <span aria-hidden className="relative flex w-3.5 shrink-0 justify-center">
            <span className="mt-1 size-2.5 rounded-full border-2 border-plum bg-paper" />
            <span className="absolute top-[18px] bottom-0 w-0.5 bg-rule" />
          </span>
          <p className="text-label text-ink-muted">Started{startedAt ? ` · ${shortDate(startedAt)}` : ""}</p>
        </li>
        <li>
          <MarginList thoughts={margin} empty={<p className="pb-6 pl-[30px] text-body text-ink-muted">No Thoughts along the way this time.</p>} />
        </li>
        <li className="flex gap-4">
          <span aria-hidden className="relative flex w-3.5 shrink-0 justify-center">
            <span className="mt-1 size-3.5 rounded-full border-2 border-plum bg-lime" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <p className="text-label text-ink">The end{finishedAt ? ` · ${shortDate(finishedAt)}` : ""}</p>
            <div className="rounded-block border border-rule bg-surface p-4">
              <p className="text-body text-ink-muted">{FINAL_QUESTION}</p>
              {final?.body ? (
                <p className="mt-2 whitespace-pre-line text-thought text-ink">{final.body}</p>
              ) : (
                <p className="mt-2 text-label text-ink-muted">You skipped this one. Leave a Thought from the book page if something comes to you.</p>
              )}
            </div>
            <WormSlot appearance="journey-end" width={36} height={24} className="ml-1" />
          </div>
        </li>
      </ol>
    </div>
  );
}
