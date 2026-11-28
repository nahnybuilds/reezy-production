"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GENERIC_ERROR, messageForDbError, NEED_NAME, SESSION_ENDED } from "@/lib/reading/errors";
import { MAX_COPY_PAGES, PROGRESS_ERROR_COPY, validateProgress, type Unit } from "@/lib/reading/position";
import { ensureDisplayName } from "@/lib/reading/profile-server";
import { firstThought, reflectionAfterCheckIn, type ReflectionPrompt } from "@/lib/reading/reflection-server";
import { cleanThoughtBody, MAX_THOUGHT_LENGTH, thoughtTargetError } from "@/lib/reading/thoughts";

export type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string };

export type SavedPosition = {
  status: "want_to_read" | "reading" | "finished";
  pct: number;
  page: number | null;
  unit: Unit;
  copyPageCount: number | null;
};

const uuid = z.string().uuid();

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? { supabase, userId: data.user.id } : null;
}

function refreshAll() {
  revalidatePath("/", "layout");
}

// ---------- progress ----------

const progressSchema = z.object({
  userBookId: uuid,
  unit: z.enum(["page", "percent"]),
  value: z.number().min(0).max(MAX_COPY_PAGES),
  copyPageCount: z.number().int().min(1).max(MAX_COPY_PAGES).nullable(),
});

/** Check-in step 1 (DESIGN §3). `log_progress` is the only way progress changes; it records a check-in. */
export type CheckInResult = {
  position: SavedPosition;
  /** Due reflection (Phase 3): the primary step-2 prompt when present (D37). */
  reflection: ReflectionPrompt | null;
  /** On finishing: the reader's first Thought, called back above the final question. */
  firstThought: { label: string; body: string } | null;
};

export async function logProgress(input: z.infer<typeof progressSchema>): Promise<Result<CheckInResult>> {
  const parsed = progressSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const { userBookId, unit, value, copyPageCount } = parsed.data;

  const { data: current } = await s.supabase.from("user_books").select("copy_page_count, work_id").eq("id", userBookId).maybeSingle();
  if (!current) return { ok: false, message: GENERIC_ERROR };
  const invalid = validateProgress({ unit, value, copyPageCount: unit === "page" ? copyPageCount ?? current.copy_page_count : null });
  if (invalid) return { ok: false, message: PROGRESS_ERROR_COPY[invalid] };

  const { data, error } = await s.supabase.rpc("log_progress", {
    p_user_book_id: userBookId,
    p_unit: unit,
    p_value: value,
    ...(copyPageCount ? { p_copy_page_count: copyPageCount } : {}),
  });
  if (error || !data) return { ok: false, message: messageForDbError(error?.message) };

  const position: SavedPosition = {
    status: data.status,
    pct: Number(data.position_pct),
    page: data.position_page,
    unit: data.position_unit,
    copyPageCount: data.copy_page_count,
  };
  const now = { pct: position.pct, page: position.page, unit: position.unit };
  const [reflection, first] = await Promise.all([
    position.status === "reading" ? reflectionAfterCheckIn(s.supabase, userBookId, current.work_id, s.userId, now) : Promise.resolve(null),
    position.status === "finished" ? firstThought(s.supabase, current.work_id, s.userId) : Promise.resolve(null),
  ]);

  // Finishing: don't refresh the page yet. Today would swap in another Reading book underneath the
  // finish flow; FinishMoment navigates to Your journey (and refreshes) when it's done.
  if (position.status !== "finished") refreshAll();
  return { ok: true, position, reflection, firstThought: first };
}

/** Book page … menu: correct the copy page count. Page positions are re-normalized through `log_progress`. */
export async function updateCopyPageCount(userBookId: string, pages: number): Promise<Result> {
  if (!uuid.safeParse(userBookId).success || !Number.isInteger(pages) || pages < 1 || pages > MAX_COPY_PAGES) {
    return { ok: false, message: PROGRESS_ERROR_COPY.copy_pages_invalid };
  }
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const { data: ub } = await s.supabase.from("user_books").select("position_unit, position_page").eq("id", userBookId).maybeSingle();
  if (!ub) return { ok: false, message: GENERIC_ERROR };

  if (ub.position_unit === "page" && ub.position_page !== null) {
    if (ub.position_page > pages) return { ok: false, message: "Your current page is past that. Log your progress first." };
    const { error } = await s.supabase.rpc("log_progress", { p_user_book_id: userBookId, p_unit: "page", p_value: ub.position_page, p_copy_page_count: pages });
    if (error) return { ok: false, message: messageForDbError(error.message) };
  } else {
    const { error } = await s.supabase.from("user_books").update({ copy_page_count: pages }).eq("id", userBookId);
    if (error) return { ok: false, message: GENERIC_ERROR };
  }
  refreshAll();
  return { ok: true };
}

// ---------- library ----------

/** Book page … menu: a Reading book can go back to Want to Read. (Finished ↔ Reading follows progress, D27.) */
export async function moveToWantToRead(userBookId: string): Promise<Result> {
  if (!uuid.safeParse(userBookId).success) return { ok: false, message: GENERIC_ERROR };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const { error } = await s.supabase.from("user_books").update({ status: "want_to_read" }).eq("id", userBookId).eq("status", "reading");
  if (error) return { ok: false, message: GENERIC_ERROR };
  refreshAll();
  return { ok: true };
}

/** Book page … menu: remove from library. Check-ins go with it; the reader's Thoughts stay (shown in You). */
export async function removeFromLibrary(userBookId: string): Promise<Result> {
  if (!uuid.safeParse(userBookId).success) return { ok: false, message: GENERIC_ERROR };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const { error } = await s.supabase.from("user_books").delete().eq("id", userBookId);
  if (error) return { ok: false, message: GENERIC_ERROR };
  refreshAll();
  return { ok: true };
}

// ---------- thoughts ----------

const thoughtSchema = z.object({
  userBookId: uuid,
  body: z.string().max(MAX_THOUGHT_LENGTH + 200),
  parentThoughtId: uuid.nullable().optional(),
  isFinal: z.boolean().optional(),
  privacy: z.enum(["private", "shared"]).optional(),
  /** Entered in the first-share prompt when the reader has no display name yet (D41). */
  displayName: z.string().max(80).nullable().optional(),
});

/**
 * Save a Thought at the reader's current place (D32: the database sets the position, clients can't).
 * Just Me by default (D42). Sharing needs a display name (D41).
 */
export async function saveThought(input: z.infer<typeof thoughtSchema>): Promise<Result<{ id: string }>> {
  const parsed = thoughtSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR };
  const body = cleanThoughtBody(parsed.data.body);
  if (!body) return { ok: false, message: "Write something first, or tap Not now." };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };

  const { data: ub } = await s.supabase.from("user_books").select("id, work_id, status").eq("id", parsed.data.userBookId).maybeSingle();
  if (!ub) return { ok: false, message: GENERIC_ERROR };
  const targetError = thoughtTargetError({ isFinal: parsed.data.isFinal ?? false, status: ub.status });
  if (targetError) return { ok: false, message: targetError };
  const privacy = parsed.data.privacy ?? "private";
  if (privacy === "shared" && !(await ensureDisplayName(s.supabase, s.userId, parsed.data.displayName))) return { ok: false, message: NEED_NAME };

  const { data, error } = await s.supabase
    .from("thoughts")
    .insert({
      user_book_id: ub.id,
      work_id: ub.work_id,
      body,
      privacy,
      parent_thought_id: parsed.data.parentThoughtId ?? null,
      is_final: parsed.data.isFinal ?? false,
      // Placeholders: the insert trigger always overwrites the position from the reader's current place.
      position_pct: 0,
      position_unit: "page",
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, message: messageForDbError(error?.message) };

  refreshAll();
  return { ok: true, id: data.id };
}

/** Edit a Thought's text. Its position can never change (D32). */
export async function editThought(thoughtId: string, rawBody: string): Promise<Result> {
  if (!uuid.safeParse(thoughtId).success) return { ok: false, message: GENERIC_ERROR };
  const body = cleanThoughtBody(rawBody);
  if (!body) return { ok: false, message: "A Thought can't be empty. Delete it instead." };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const { data, error } = await s.supabase.from("thoughts").update({ body }).eq("id", thoughtId).is("deleted_at", null).select("id");
  if (error || !data?.length) return { ok: false, message: GENERIC_ERROR };
  refreshAll();
  return { ok: true };
}

/** Soft delete (D32): the words are erased, the row stays so chains and others' replies aren't corrupted. */
export async function deleteThought(thoughtId: string): Promise<Result> {
  if (!uuid.safeParse(thoughtId).success) return { ok: false, message: GENERIC_ERROR };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const { data, error } = await s.supabase
    .from("thoughts")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", thoughtId)
    .is("deleted_at", null)
    .select("id");
  if (error || !data?.length) return { ok: false, message: GENERIC_ERROR };
  refreshAll();
  return { ok: true };
}

// ---------- reflection ----------

const respondSchema = z.object({
  eventId: uuid,
  userBookId: uuid,
  body: z.string().max(MAX_THOUGHT_LENGTH + 200),
  privacy: z.enum(["private", "shared"]).optional(),
  displayName: z.string().max(80).nullable().optional(),
});

/** Respond to a resurfaced Thought: a new Thought linked to it (D17), and the event marked responded. */
export async function respondToReflection(input: z.infer<typeof respondSchema>): Promise<Result<{ id: string }>> {
  const parsed = respondSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const { data: ev } = await s.supabase
    .from("reflection_events")
    .select("id, thought_id, user_book_id, resolved_at")
    .eq("id", parsed.data.eventId)
    .maybeSingle();
  if (!ev || ev.user_book_id !== parsed.data.userBookId) return { ok: false, message: GENERIC_ERROR };

  const saved = await saveThought({
    userBookId: ev.user_book_id,
    body: parsed.data.body,
    parentThoughtId: ev.thought_id,
    privacy: parsed.data.privacy,
    displayName: parsed.data.displayName,
  });
  if (!saved.ok) return saved;
  await s.supabase
    .from("reflection_events")
    .update({ outcome: "responded", response_thought_id: saved.id, resolved_at: new Date().toISOString() })
    .eq("id", ev.id);
  refreshAll();
  return saved;
}

/** "Not now" (skipped, D30) or "Write something new instead" — both count as declining this time. */
export async function declineReflection(eventId: string, outcome: "skipped" | "new_instead"): Promise<Result> {
  if (!uuid.safeParse(eventId).success || (outcome !== "skipped" && outcome !== "new_instead")) return { ok: false, message: GENERIC_ERROR };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const { error } = await s.supabase
    .from("reflection_events")
    .update({ outcome, resolved_at: new Date().toISOString() })
    .eq("id", eventId)
    .eq("outcome", "shown");
  if (error) return { ok: false, message: GENERIC_ERROR };
  refreshAll();
  return { ok: true };
}

// ---------- account ----------

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/welcome");
}
