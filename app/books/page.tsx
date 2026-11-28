import { redirect } from "next/navigation";
import { BooksView, type ShelfBook } from "@/components/books/BooksView";
import { AppMain } from "@/components/nav/AppNav";
import { formatPosition } from "@/lib/reading/position";
import { shortDate } from "@/lib/reading/thoughts";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Books (DESIGN §2, Figma D1–D4): search on top, then Reading · Want to Read · Finished shelves. */
export default async function BooksPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/welcome");

  const { data } = await supabase
    .from("user_books")
    .select("id, status, position_pct, position_page, position_unit, copy_page_count, finished_at, updated_at, works(ol_work_key, title, authors, cover_id)")
    .eq("user_id", auth.user.id)
    .order("updated_at", { ascending: false });

  const books: ShelfBook[] = (data ?? []).flatMap((b) =>
    b.works
      ? [{
          userBookId: b.id,
          olWorkKey: b.works.ol_work_key,
          title: b.works.title,
          author: b.works.authors[0] ?? null,
          coverId: b.works.cover_id,
          status: b.status,
          pct: Number(b.position_pct),
          detail:
            b.status === "reading"
              ? formatPosition({ unit: b.position_unit, page: b.position_page, pct: Number(b.position_pct), copyPageCount: b.copy_page_count }).label
              : b.status === "finished" && b.finished_at
                ? `Finished ${shortDate(b.finished_at)}`
                : null,
        }]
      : [],
  );

  return (
    <AppMain>
      <BooksView books={books} />
    </AppMain>
  );
}
