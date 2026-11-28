import { redirect } from "next/navigation";
import { AppNav } from "@/components/nav/AppNav";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { TodayView } from "@/components/today/TodayView";
import { WantToReadToday } from "@/components/today/WantToReadToday";
import { formatPosition } from "@/lib/reading/position";
import { waitingReflection } from "@/lib/reading/reflection-server";
import { thoughtPositionLabel } from "@/lib/reading/thoughts";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Today (DESIGN §1: `/`). Shows, in order:
 * 1. the Reading book picked in the switcher (`?book=`), else the most recently updated one (D13),
 * 2. otherwise the latest Want to Read book with Start reading,
 * 3. otherwise first-run onboarding ("What are you reading right now?").
 */
type Supabase = Awaited<ReturnType<typeof createClient>>;

/** In-app reply visibility (PRODUCT §9, D19): one quiet line, e.g. "2 replies to your Thought at p. 84". */
async function replyNotice(supabase: Supabase, userId: string) {
  const { data: mine } = await supabase
    .from("thoughts")
    .select("id, author_seen_replies_at, position_pct, position_page, position_unit, works(ol_work_key)")
    .eq("user_id", userId)
    .eq("privacy", "shared")
    .is("deleted_at", null);
  if (!mine?.length) return null;
  const { data: replies } = await supabase
    .from("replies")
    .select("thought_id, created_at")
    .in("thought_id", mine.map((t) => t.id))
    .neq("user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  const ms = (iso: string) => new Date(iso).getTime();
  for (const r of replies ?? []) {
    const t = mine.find((m) => m.id === r.thought_id);
    if (!t || ms(r.created_at) <= ms(t.author_seen_replies_at) || !t.works) continue;
    const count = (replies ?? []).filter((x) => x.thought_id === t.id && ms(x.created_at) > ms(t.author_seen_replies_at)).length;
    const at = thoughtPositionLabel({ positionUnit: t.position_unit, positionPage: t.position_page, positionPct: Number(t.position_pct) });
    return { text: `${count} ${count === 1 ? "reply" : "replies"} to your Thought at ${at}`, href: `/book/${t.works.ol_work_key}?tab=readers&thread=${t.id}` };
  }
  return null;
}

export default async function Today({ searchParams }: PageProps<"/">) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/welcome");
  const picked = (await searchParams).book;

  const { data: books } = await supabase
    .from("user_books")
    .select("id, work_id, status, position_pct, position_page, position_unit, copy_page_count, last_check_in_at, updated_at, created_at, works(ol_work_key, title, authors, cover_id)")
    .eq("user_id", auth.user.id)
    .in("status", ["reading", "want_to_read"])
    .order("updated_at", { ascending: false });

  const readingBooks = (books ?? []).filter((b) => b.status === "reading" && b.works);
  const reading = readingBooks.find((b) => b.id === picked) ?? readingBooks[0];

  if (reading?.works) {
    const [{ count }, { data: marks }, waiting, notice] = await Promise.all([
      supabase.from("check_ins").select("id", { count: "exact", head: true }).eq("user_id", auth.user.id),
      supabase.from("thoughts").select("position_pct").eq("user_id", auth.user.id).eq("work_id", reading.work_id).is("deleted_at", null),
      waitingReflection(supabase, reading.id, { pct: Number(reading.position_pct), page: reading.position_page, unit: reading.position_unit }),
      replyNotice(supabase, auth.user.id),
    ]);
    return (
      <TodayView
        firstRun={(count ?? 0) <= 1}
        waiting={waiting}
        notice={notice}
        book={{
          userBookId: reading.id,
          olWorkKey: reading.works.ol_work_key,
          title: reading.works.title,
          authors: reading.works.authors,
          coverId: reading.works.cover_id,
          unit: reading.position_unit,
          page: reading.position_page,
          pct: Number(reading.position_pct),
          copyPageCount: reading.copy_page_count,
          marks: (marks ?? []).map((m) => Number(m.position_pct)),
        }}
        others={readingBooks.flatMap((b) =>
          b.id === reading.id || !b.works
            ? []
            : [{
                userBookId: b.id,
                title: b.works.title,
                authors: b.works.authors,
                coverId: b.works.cover_id,
                progressLabel: formatPosition({ unit: b.position_unit, page: b.position_page, pct: Number(b.position_pct), copyPageCount: b.copy_page_count }).label,
              }],
        )}
      />
    );
  }

  const want = books?.find((b) => b.status === "want_to_read" && b.works);
  if (want?.works) {
    return (
      <WantToReadToday
        book={{
          olWorkKey: want.works.ol_work_key,
          title: want.works.title,
          authors: want.works.authors,
          coverId: want.works.cover_id,
          copyPageCount: want.copy_page_count,
        }}
      />
    );
  }

  // Finished everything? Not a first run: keep the navigation and skip the welcome copy (DESIGN §4 Finishing, step 4).
  const { count: finished } = await supabase.from("user_books").select("id", { count: "exact", head: true }).eq("user_id", auth.user.id);
  if ((finished ?? 0) > 0) {
    return (
      <>
        <AppNav />
        <Onboarding returning />
      </>
    );
  }
  return <Onboarding />;
}
