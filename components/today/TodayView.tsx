import Link from "next/link";
import type { ReactNode } from "react";
import { LogoSlot } from "@/components/brand/LogoSlot";
import { WormSlot } from "@/components/brand/WormSlot";
import { AppMain } from "@/components/nav/AppNav";
import { Cover } from "@/components/ui/Cover";
import { ProgressLine } from "@/components/ui/ProgressLine";
import { formatPosition, type Unit } from "@/lib/reading/position";
import type { ReflectionPrompt } from "@/lib/reading/reflection-server";
import { BookSwitcher, type SwitcherBook } from "./BookSwitcher";
import { TodayActions } from "./TodayActions";
import { TodayDate } from "./TodayDate";

export type TodayBook = {
  userBookId: string;
  olWorkKey: string;
  title: string;
  authors: string[];
  coverId: number | null;
  unit: Unit;
  page: number | null;
  pct: number;
  copyPageCount: number | null;
  /** Positions (0–100) of the reader's Thoughts in this book — pink margin marks. */
  marks: number[];
};

export function Masthead() {
  return (
    <div className="flex items-center justify-between md:hidden">
      <LogoSlot height={24} />
      <TodayDate />
    </div>
  );
}

/** Cover, title and italic byline — shared by the Today states (Figma A7/B1). */
export function BookHero({ title, authors, coverId, coverWidth = 136, worm, titleSlot }: { title: string; authors: string[]; coverId: number | null; coverWidth?: number; worm?: boolean; titleSlot?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative">
        {worm && (
          // Worm #2 peeks over the cover's top edge, first run only (DESIGN §8). Behind the cover.
          <WormSlot appearance="first-run-today" width={72} height={48} className="absolute -top-[34px] left-[78px] z-0" />
        )}
        <Cover title={title} author={authors[0]} coverId={coverId} width={coverWidth} className="relative z-10" />
      </div>
      {titleSlot ?? <h1 className="mt-[18px] text-heading">{title}</h1>}
      {authors[0] && <p className="font-reader text-[17px] leading-6 italic text-ink-muted">by {authors[0]}</p>}
    </div>
  );
}

/**
 * Today for a Reading book (Figma A7 first run / B1): calm, nearly empty, one button (DESIGN §7).
 */
export function TodayView({ book, others, firstRun, waiting = null, notice = null }: { book: TodayBook; others: SwitcherBook[]; firstRun: boolean; waiting?: ReflectionPrompt | null; notice?: { text: string; href: string } | null }) {
  const pos = formatPosition({ unit: book.unit, page: book.page, pct: book.pct, copyPageCount: book.copyPageCount });
  return (
    <AppMain>
      <Masthead />
      <div className="mt-6 md:mt-4">
        <BookHero
          title={book.title}
          authors={book.authors}
          coverId={book.coverId}
          worm={firstRun}
          titleSlot={others.length ? <BookSwitcher title={book.title} others={others} /> : undefined}
        />
      </div>
      <div className="mt-6 flex flex-col gap-2">
        <p className="flex items-baseline gap-2">
          <span className="text-page-number text-plum">{pos.primary}</span>
          {pos.secondary && <span className="text-body text-ink-muted">{pos.secondary}</span>}
        </p>
        <ProgressLine pct={book.pct} marks={book.marks} label={pos.label} />
      </div>
      <TodayActions
        book={{
          userBookId: book.userBookId,
          olWorkKey: book.olWorkKey,
          title: book.title,
          authors: book.authors,
          coverId: book.coverId,
          unit: book.unit,
          page: book.page,
          pct: book.pct,
          copyPageCount: book.copyPageCount,
          status: "reading",
        }}
        olWorkKey={book.olWorkKey}
        waiting={waiting}
      />
      {notice && (
        <Link href={notice.href} className="mt-4 flex items-center gap-3 border-y border-rule py-4">
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-plum" />
          <span className="flex-1 text-body text-ink">{notice.text}</span>
          <svg aria-hidden width="6" height="12" viewBox="0 0 6 12" className="text-ink-muted"><path d="M1 1l4 5-4 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </Link>
      )}
      {firstRun && (
        <div className="mt-8 rounded-block border border-rule bg-surface p-4">
          <p className="text-body">When you&rsquo;re reading, check in here. Reezy will keep your place and your thoughts.</p>
        </div>
      )}
    </AppMain>
  );
}
