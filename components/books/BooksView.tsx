"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { WormSlot } from "@/components/brand/WormSlot";
import { BookSearch } from "@/components/onboarding/BookSearch";
import { Cover } from "@/components/ui/Cover";
import { ProgressLine } from "@/components/ui/ProgressLine";

export type ShelfBook = {
  userBookId: string;
  olWorkKey: string;
  title: string;
  author: string | null;
  coverId: number | null;
  status: "want_to_read" | "reading" | "finished";
  pct: number;
  detail: string | null;
};

const SHELVES = [
  { key: "reading", label: "Reading", empty: "Nothing on the go. Search for what you're reading." },
  { key: "want_to_read", label: "Want to Read", empty: "Save books you'd like to read next." },
  { key: "finished", label: "Finished", empty: "Books you finish land here, with your Thoughts." },
] as const;

/** Search field at top; while typing, results replace the shelves (DESIGN §2, §6). */
export function BooksView({ books }: { books: ShelfBook[] }) {
  const [searching, setSearching] = useState(false);
  const [shelf, setShelf] = useState<(typeof SHELVES)[number]["key"]>(() => (books.some((b) => b.status === "reading") || !books.length ? "reading" : books[0].status));
  const router = useRouter();
  const current = SHELVES.find((s) => s.key === shelf) ?? SHELVES[0];
  const list = books.filter((b) => b.status === shelf);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-heading">Books</h1>
      <BookSearch autoFocus={false} onActiveChange={setSearching} onPick={(b) => router.push(`/book/${b.olWorkKey}`)} />

      {!searching && (
        <>
          <div role="tablist" aria-label="Shelves" className="flex w-fit rounded-full bg-rule p-[3px]">
            {SHELVES.map((s) => {
              const n = books.filter((b) => b.status === s.key).length;
              return (
                <button
                  key={s.key}
                  role="tab"
                  type="button"
                  aria-selected={shelf === s.key}
                  onClick={() => setShelf(s.key)}
                  className={`min-h-9 rounded-full px-4 text-label ${shelf === s.key ? "bg-surface text-ink" : "text-ink-muted"}`}
                >
                  {s.label}{n ? ` · ${n}` : ""}
                </button>
              );
            })}
          </div>

          <div role="tabpanel" aria-label={current.label}>
            {list.length ? (
              <ul className="flex flex-col">
                {list.map((b) => (
                  <li key={b.userBookId}>
                    <Link href={`/book/${b.olWorkKey}`} className="flex items-center gap-4 border-b border-rule py-3.5">
                      <Cover title={b.title} author={b.author ?? undefined} coverId={b.coverId} width={48} />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="truncate text-body-strong text-ink">{b.title}</span>
                        {b.author && <span className="truncate text-label text-ink-muted">{b.author}</span>}
                        {b.status === "reading" && <ProgressLine pct={b.pct} label={b.detail ?? "Reading"} className="mt-0.5 max-w-[220px]" />}
                        {b.detail && b.status !== "reading" && <span className="text-label text-ink-muted">{b.detail}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="relative mt-6 flex flex-col items-start gap-2 pt-10">
                <WormSlot appearance="empty-state" width={72} height={48} className="absolute top-0 left-0" />
                <span aria-hidden className="block h-px w-full bg-rule" />
                <p className="text-body text-ink-muted">{current.empty}</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
