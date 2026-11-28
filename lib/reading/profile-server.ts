import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export function cleanDisplayName(raw: string | null | undefined): string | null {
  const name = (raw ?? "").replace(/\s+/g, " ").trim();
  return name.length >= 1 && name.length <= 40 ? name : null;
}

/**
 * Sharing needs a display name (D41). Uses the stored one, or saves the one just entered.
 * Returns false when there is neither (the UI then asks for one).
 */
export async function ensureDisplayName(supabase: Supabase, userId: string, provided?: string | null): Promise<boolean> {
  const { data } = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();
  if (data?.display_name) return true;
  const name = cleanDisplayName(provided);
  if (!name) return false;
  const { error } = await supabase.from("profiles").update({ display_name: name }).eq("id", userId);
  return !error;
}
