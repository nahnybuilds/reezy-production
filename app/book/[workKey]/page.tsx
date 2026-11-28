import { notFound, redirect } from "next/navigation";
import { BookActions, type BookUserState } from "@/components/book/BookActions";
import { Description } from "@/components/book/Description";
import { JourneyView } from "@/components/finish/JourneyView";
import { AppMain } from "@/components/nav/AppNav";
import { ReadersList, type ReaderNote } from "@/components/readers/ReadersList";
import { MarginList } from "@/components/thoughts/MarginList";
import { thoughtPositionLabel } from "@/lib/reading/thoughts";
import Link from "next/link";
import { Cover } from "@/components/ui/Cover";
import { ProgressLine } from "@/components/ui/ProgressLine";
import { openLibraryContact } from "@/lib/env";
import { getWork, isWorkKey, OpenLibraryError, resultMeta } from "@/lib/openlibrary";
import { formatPosition } from "@/lib/reading/position";
import { THOUGHT_COLUMNS, toThought } from "@/lib/reading/rows";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type BookInfo = {
  olWorkKey: string;
  title: string;
  authors: string[];
  firstPublishYear: number | null;
  coverId: number | null;
  pageCountMedian: number | null;
  description: string | null;
};

/**
 * Book page (DESIGN §2, Figma C2–C3 / E1 / DK2): hero, progress, status-dependent primary action,
 * collapsed description, then Your margin. The Readers conversation arrives with the shared layer.
 */
export default async function BookPage({ params, searchParams }: PageProps<"/book/[workKey]">) {
  const { workKey } = await params;
  const sp = await searchParams;
  const view = sp.view;
  const tab = sp.tab === "readers" ? "readers" : "margin";
  if (!isWorkKey(workKey)) notFound();

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/welcome");

  const { data: work } = await supabase
    .from("works")
    .select("id, ol_work_key, title, authors, first_publish_year, cover_id, page_count_median, description")
    .eq("ol_work_key", workKey)
    .maybeSingle();

  let info: BookInfo;
  if (work) {
    info = {
      olWorkKey: work.ol_work_key,
      title: work.title,
      authors: work.authors,
      firstPublishYear: work.first_publish_year,
      coverId: work.cover_id,
      pageCountMedian: work.page_count_median,
      description: work.description,
    };
  } else {
    // Not cached yet (opened from search): read it from Open Library; nothing is stored until it's added.
    let ol;
    try {
      ol = await getWork(workKey, openLibraryContact());
    } catch (e) {
      if (!(e instanceof OpenLibraryError)) throw e;
      return (
        <AppMain>
          <p className="text-body-strong">Couldn&rsquo;t reach the book library.</p>
          <p className="mt-2 text-body text-ink-muted">Check your connection and try again. Your books and Thoughts are safe.</p>
        </AppMain>
      );
    }
    if (!ol) notFound();
    info = ol;
  }

  const [{ data: ub }, { data: rows }] = work
    ? await Promise.all([
        supabase
          .from("user_books")
          .select("id, status, position_pct, position_page, position_unit, copy_page_count, started_at, finished_at")
          .eq("user_id", auth.user.id)
          .eq("work_id", work.id)
          .maybeSingle(),
        supabase.from("thoughts").select(THOUGHT_COLUMNS).eq("user_id", auth.user.id).eq("work_id", work.id).is("deleted_at", null),
      ])
    : ([{ data: null }, { data: null }] as const);

  const thoughts = (rows ?? []).map(toThought);

  // Readers (PRODUCT §6): RLS returns only shared Thoughts the viewer may see — at or behind their position
  // when Reading, all when Finished, none for Want to Read / not in library (D15). Counts come from
  // content-free functions (D45, D55).
  const { data: sharedRows } = work
    ? await supabase
        .from("thoughts")
        .select("id, body, user_id, position_pct, position_page, position_unit, created_at, profiles!thoughts_user_id_fkey(display_name, avatar_url), likes(user_id), replies(id, deleted_at)")
        .eq("work_id", work.id)
        .eq("privacy", "shared")
        .is("deleted_at", null)
        .order("position_pct", { ascending: true })
        .order("created_at", { ascending: true })
    : { data: null };
  const notes: ReaderNote[] = (sharedRows ?? []).flatMap((t) =>
    t.body
      ? [{
          id: t.id,
          body: t.body,
          positionLabel: thoughtPositionLabel({ positionUnit: t.position_unit, positionPage: t.position_page, positionPct: Number(t.position_pct) }),
          authorName: t.profiles?.display_name ?? "A reader",
          avatarUrl: t.profiles?.avatar_url ?? null,
          mine: t.user_id === auth.user.id,
          likeCount: t.likes.length,
          liked: t.likes.some((l) => l.user_id === auth.user.id),
          replyCount: t.replies.filter((r) => !r.deleted_at).length,
        }]
      : [],
  );
  const replyCounts = Object.fromEntries(notes.filter((n) => n.mine).map((n) => [n.id, n.replyCount]));
  const canSeeReaders = ub?.status === "reading" || ub?.status === "finished";
  const [ahead, talking] = work
    ? await Promise.all([
        ub?.status === "reading" ? supabase.rpc("thoughts_ahead", { p_work: work.id }).then((r) => r.data ?? 0) : Promise.resolve(0),
        canSeeReaders ? Promise.resolve(0) : supabase.rpc("readers_talking", { p_work: work.id }).then((r) => r.data ?? 0),
      ])
    : [0, 0];
  const state: BookUserState | null = ub
    ? { userBookId: ub.id, status: ub.status, unit: ub.position_unit, page: ub.position_page, pct: Number(ub.position_pct), copyPageCount: ub.copy_page_count }
    : null;
  const pos = state ? formatPosition({ unit: state.unit, page: state.page, pct: state.pct, copyPageCount: state.copyPageCount }) : null;
  const statusLabel = state ? { want_to_read: "Want to Read", reading: "Reading", finished: "Finished" }[state.status] : null;

  if (view === "journey" && ub?.status === "finished") {
    return (
      <AppMain>
        <JourneyView
          olWorkKey={info.olWorkKey}
          title={info.title}
          author={info.authors[0] ?? null}
          coverId={info.coverId}
          startedAt={ub.started_at}
          finishedAt={ub.finished_at}
          thoughts={thoughts}
        />
      </AppMain>
    );
  }

  return (
    <AppMain wide>
      <div className="flex flex-col gap-10 md:flex-row md:items-start md:gap-[100px]">
        {/* Book column (sticky on desktop, DESIGN §5) */}
        <section aria-label="Book" className="flex flex-col md:sticky md:top-[120px] md:w-[300px] md:shrink-0">
          <div className="flex justify-center md:justify-start">
            <Cover title={info.title} author={info.authors[0]} coverId={info.coverId} width={136} />
          </div>
          <h1 className="mt-5 text-center text-heading md:text-left">{info.title}</h1>
          <p className="mt-1 text-center text-label text-ink-muted md:text-left">
            {resultMeta({ authors: info.authors, firstPublishYear: info.firstPublishYear, pageCountMedian: state?.copyPageCount ?? info.pageCountMedian })}
          </p>

          {state && pos && state.status !== "want_to_read" && (
            <div className="mt-5 flex flex-col gap-2">
              <p className="flex items-baseline gap-2">
                <span className="text-label text-plum">{statusLabel}</span>
                {state.status === "reading" && (
                  <span className="text-body text-ink-muted">{`${pos.primary}${pos.secondary ? ` ${pos.secondary}` : ""}`}</span>
                )}
              </p>
              <ProgressLine pct={state.pct} marks={thoughts.map((t) => t.positionPct)} label={state.status === "finished" ? "Finished" : pos.label} />
            </div>
          )}
          {state?.status === "want_to_read" && <p className="mt-5 text-center text-label text-plum md:text-left">Want to Read</p>}

          <div className="mt-5">
            <BookActions
              book={{ olWorkKey: info.olWorkKey, title: info.title, authors: info.authors, coverId: info.coverId, pageCountMedian: info.pageCountMedian }}
              state={state}
            />
          </div>

          {info.description && (
            <div className="mt-6">
              <Description text={info.description} />
            </div>
          )}
        </section>

        {/* Margin column (640): Your margin · Readers (D53) */}
        <section aria-label="Thoughts" className="min-w-0 flex-1 md:max-w-reading">
          <div role="tablist" aria-label="Thoughts" className="mb-6 flex w-fit rounded-full bg-rule p-[3px]">
            {([
              ["margin", `Your margin${thoughts.length ? ` · ${thoughts.length}` : ""}`],
              ["readers", `Readers${canSeeReaders ? (notes.length ? ` · ${notes.length}` : "") : talking ? ` · ${talking}` : ""}`],
            ] as const).map(([key, text]) => (
              <Link
                key={key}
                role="tab"
                aria-selected={tab === key}
                href={key === "readers" ? `/book/${info.olWorkKey}?tab=readers` : `/book/${info.olWorkKey}`}
                scroll={false}
                className={`flex min-h-9 items-center rounded-full px-4 text-label ${tab === key ? "bg-surface text-ink" : "text-ink-muted"}`}
              >
                {text}
              </Link>
            ))}
          </div>

          {tab === "margin" ? (
            <MarginList
              thoughts={thoughts}
              replyCounts={replyCounts}
              olWorkKey={info.olWorkKey}
              empty={
                <p className="text-body text-ink-muted">
                  {state && state.status !== "want_to_read"
                    ? "Nothing in your margin yet. Leave a Thought when something stays with you."
                    : "Start reading to keep Thoughts in the margin of this book."}
                </p>
              }
            />
          ) : canSeeReaders && state && pos ? (
            <ReadersList notes={notes} boundary={state.status === "reading" ? { hereLabel: pos.primary, ahead } : null} />
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-body-strong">
                {talking > 0 ? `${talking} ${talking === 1 ? "reader is" : "readers are"} talking about this.` : "No one is talking about this book yet."}
              </p>
              <p className="text-body text-ink-muted">Start reading to see what readers shared, up to your page. Nothing ahead of you is ever shown.</p>
            </div>
          )}
        </section>
      </div>
    </AppMain>
  );
}
