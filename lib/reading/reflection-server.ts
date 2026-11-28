import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { pickReflection, reflectionHeadline } from "./reflection";
import { shortDate, thoughtPositionLabel } from "./thoughts";
import type { Unit } from "./position";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type ReflectionPrompt = {
  eventId: string;
  thoughtId: string;
  body: string;
  headline: string;
  thenLabel: string;
  thenDate: string;
  nowLabel: string;
};

type Now = { pct: number; page: number | null; unit: Unit };

function nowLabel(now: Now) {
  return now.unit === "page" && now.page !== null ? `p. ${now.page}` : `${Math.round(now.pct)}%`;
}

async function promptFor(supabase: Supabase, eventId: string, thoughtId: string, now: Now): Promise<ReflectionPrompt | null> {
  const { data: t } = await supabase
    .from("thoughts")
    .select("id, body, position_pct, position_page, position_unit, created_at, deleted_at")
    .eq("id", thoughtId)
    .maybeSingle();
  if (!t || t.deleted_at || !t.body) return null;
  const thenPage = t.position_unit === "page" ? t.position_page : null;
  return {
    eventId,
    thoughtId: t.id,
    body: t.body,
    headline: reflectionHeadline({ page: thenPage, createdAt: t.created_at }, { page: now.unit === "page" ? now.page : null, at: new Date() }),
    thenLabel: thoughtPositionLabel({ positionUnit: t.position_unit, positionPage: t.position_page, positionPct: Number(t.position_pct) }),
    thenDate: shortDate(t.created_at),
    nowLabel: nowLabel(now),
  };
}

/** A reflection offered at check-in and left unanswered waits on Today (D37). */
export async function waitingReflection(supabase: Supabase, userBookId: string, now: Now): Promise<ReflectionPrompt | null> {
  const { data: ev } = await supabase
    .from("reflection_events")
    .select("id, thought_id")
    .eq("user_book_id", userBookId)
    .eq("outcome", "shown")
    .is("resolved_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return ev ? promptFor(supabase, ev.id, ev.thought_id, now) : null;
}

/**
 * After a check-in: show the waiting reflection if there is one, otherwise pick a new one (rules in
 * reflection.ts) and record it as shown. Returns null when nothing is due.
 */
export async function reflectionAfterCheckIn(supabase: Supabase, userBookId: string, workId: string, userId: string, now: Now): Promise<ReflectionPrompt | null> {
  const waiting = await waitingReflection(supabase, userBookId, now);
  if (waiting) return waiting;

  const [{ data: thoughts }, { data: events }] = await Promise.all([
    supabase
      .from("thoughts")
      .select("id, position_pct, chain_root_id, is_final, created_at")
      .eq("user_id", userId)
      .eq("work_id", workId)
      .is("deleted_at", null),
    supabase.from("reflection_events").select("thought_id, outcome, shown_at_pct, resolved_at").eq("user_book_id", userBookId),
  ]);

  const pick = pickReflection(
    (thoughts ?? []).map((t) => ({ id: t.id, positionPct: Number(t.position_pct), chainRootId: t.chain_root_id, isFinal: t.is_final, createdAt: t.created_at })),
    (events ?? []).map((e) => ({ thoughtId: e.thought_id, outcome: e.outcome, shownAtPct: Number(e.shown_at_pct), resolvedAt: e.resolved_at })),
    now.pct,
  );
  if (!pick) return null;

  const { data: ev, error } = await supabase
    .from("reflection_events")
    .insert({ user_book_id: userBookId, thought_id: pick.id, shown_at_pct: now.pct, outcome: "shown" })
    .select("id")
    .single();
  if (error || !ev) return null;
  return promptFor(supabase, ev.id, pick.id, now);
}

/** The reader's first Thought in this book — the callback above the final question (DESIGN §11 Finish). */
export async function firstThought(supabase: Supabase, workId: string, userId: string): Promise<{ label: string; body: string } | null> {
  const { data } = await supabase
    .from("thoughts")
    .select("body, position_pct, position_page, position_unit")
    .eq("user_id", userId)
    .eq("work_id", workId)
    .eq("is_final", false)
    .is("deleted_at", null)
    .order("position_pct", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!data?.body) return null;
  return { label: thoughtPositionLabel({ positionUnit: data.position_unit, positionPage: data.position_page, positionPct: Number(data.position_pct) }), body: data.body };
}
