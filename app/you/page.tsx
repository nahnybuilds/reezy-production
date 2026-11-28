import { redirect } from "next/navigation";
import { AppMain } from "@/components/nav/AppNav";
import { YouView, type BookThoughts } from "@/components/you/YouView";
import { THOUGHT_COLUMNS, toThought } from "@/lib/reading/rows";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * You (DESIGN §2, Figma I1–I2): name, all Thoughts grouped by book (newest first), filter All / Shared,
 * settings as a collapsed inline section. No reading history (D40).
 */
export default async function YouPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/welcome");

  const [{ data: profile }, { data: rows }] = await Promise.all([
    supabase.from("profiles").select("display_name, avatar_url").eq("id", auth.user.id).maybeSingle(),
    supabase
      .from("thoughts")
      .select(`${THOUGHT_COLUMNS}, works(ol_work_key, title, authors, cover_id)` as const)
      .eq("user_id", auth.user.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
  ]);

  const groups = new Map<string, BookThoughts>();
  for (const r of rows ?? []) {
    if (!r.works) continue;
    const key = r.works.ol_work_key;
    const g = groups.get(key) ?? { olWorkKey: key, title: r.works.title, author: r.works.authors[0] ?? null, coverId: r.works.cover_id, thoughts: [] };
    g.thoughts.push(toThought(r));
    groups.set(key, g);
  }

  return (
    <AppMain>
      <YouView name={profile?.display_name ?? null} email={auth.user.email ?? null} avatarUrl={profile?.avatar_url ?? null} books={[...groups.values()]} />
    </AppMain>
  );
}
