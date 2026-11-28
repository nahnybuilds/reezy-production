"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { GENERIC_ERROR, NEED_NAME, SESSION_ENDED } from "@/lib/reading/errors";
import { cleanDisplayName, ensureDisplayName } from "@/lib/reading/profile-server";
import { thoughtPositionLabel } from "@/lib/reading/thoughts";

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string };

const uuid = z.string().uuid();
const MAX_REPLY = 2000;

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? { supabase, userId: data.user.id } : null;
}

function refreshAll() {
  revalidatePath("/", "layout");
}

// ---------- sharing (PRODUCT §6, D41, D42) ----------

/** For the first-share explanation: has the reader shared before, and do they have a display name? */
export async function sharingInfo(): Promise<{ displayName: string | null; hasShared: boolean }> {
  const s = await session();
  if (!s) return { displayName: null, hasShared: false };
  const [{ data: profile }, { count }] = await Promise.all([
    s.supabase.from("profiles").select("display_name").eq("id", s.userId).maybeSingle(),
    s.supabase.from("thoughts").select("id", { count: "exact", head: true }).eq("user_id", s.userId).eq("privacy", "shared"),
  ]);
  return { displayName: profile?.display_name ?? null, hasShared: (count ?? 0) > 0 };
}

/** Share a Thought with readers, or make it Just Me again (replies and likes stay stored but hidden, D32). */
export async function setThoughtPrivacy(thoughtId: string, privacy: "private" | "shared", displayName?: string | null): Promise<Result> {
  if (!uuid.safeParse(thoughtId).success || (privacy !== "private" && privacy !== "shared")) return { ok: false, message: GENERIC_ERROR };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  if (privacy === "shared" && !(await ensureDisplayName(s.supabase, s.userId, displayName))) return { ok: false, message: NEED_NAME };
  const { data, error } = await s.supabase.from("thoughts").update({ privacy }).eq("id", thoughtId).is("deleted_at", null).select("id");
  if (error || !data?.length) return { ok: false, message: GENERIC_ERROR };
  refreshAll();
  return { ok: true };
}

// ---------- thread: likes, replies, reports ----------

export type ThreadReply = { id: string; body: string; authorName: string; avatarUrl: string | null; mine: boolean; createdAt: string };
export type Thread = {
  thoughtId: string;
  body: string;
  positionLabel: string;
  authorName: string;
  avatarUrl: string | null;
  mine: boolean;
  likeCount: number;
  liked: boolean;
  replies: ThreadReply[];
};

/** A shared Thought and its replies — only if RLS lets this reader see it (spoiler rules, D15/D26). */
export async function getThread(thoughtId: string): Promise<Result<{ thread: Thread }>> {
  if (!uuid.safeParse(thoughtId).success) return { ok: false, message: GENERIC_ERROR };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };

  const { data: t } = await s.supabase
    .from("thoughts")
    .select("id, body, user_id, privacy, deleted_at, position_pct, position_page, position_unit, profiles!thoughts_user_id_fkey(display_name, avatar_url), likes(user_id)")
    .eq("id", thoughtId)
    .maybeSingle();
  if (!t || t.deleted_at || t.privacy !== "shared" || !t.body) return { ok: false, message: "This Thought isn't available." };

  const { data: replies } = await s.supabase
    .from("replies")
    .select("id, body, user_id, created_at, deleted_at, profiles!replies_user_id_fkey(display_name, avatar_url)")
    .eq("thought_id", thoughtId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true });

  const mine = t.user_id === s.userId;
  if (mine) {
    // Opening your own thread clears its reply notice (D19: in-app only).
    await s.supabase.from("thoughts").update({ author_seen_replies_at: new Date().toISOString() }).eq("id", thoughtId);
  }

  return {
    ok: true,
    thread: {
      thoughtId: t.id,
      body: t.body,
      positionLabel: thoughtPositionLabel({ positionUnit: t.position_unit, positionPage: t.position_page, positionPct: Number(t.position_pct) }),
      authorName: t.profiles?.display_name ?? "A reader",
      avatarUrl: t.profiles?.avatar_url ?? null,
      mine,
      likeCount: t.likes.length,
      liked: t.likes.some((l) => l.user_id === s.userId),
      replies: (replies ?? []).flatMap((r) =>
        r.body
          ? [{ id: r.id, body: r.body, authorName: r.profiles?.display_name ?? "A reader", avatarUrl: r.profiles?.avatar_url ?? null, mine: r.user_id === s.userId, createdAt: r.created_at }]
          : [],
      ),
    },
  };
}

export async function setLike(thoughtId: string, liked: boolean): Promise<Result> {
  if (!uuid.safeParse(thoughtId).success) return { ok: false, message: GENERIC_ERROR };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const { error } = liked
    ? await s.supabase.from("likes").upsert({ thought_id: thoughtId }, { onConflict: "user_id,thought_id", ignoreDuplicates: true })
    : await s.supabase.from("likes").delete().eq("thought_id", thoughtId).eq("user_id", s.userId);
  if (error) return { ok: false, message: GENERIC_ERROR };
  refreshAll();
  return { ok: true };
}

/** Replies inherit the parent's spoiler position (D26); a reply needs a display name like sharing does. */
export async function addReply(thoughtId: string, rawBody: string, displayName?: string | null): Promise<Result> {
  if (!uuid.safeParse(thoughtId).success) return { ok: false, message: GENERIC_ERROR };
  const body = rawBody.replace(/\r\n/g, "\n").trim();
  if (!body || body.length > MAX_REPLY) return { ok: false, message: body ? "Keep replies under 2,000 characters." : "Write a reply first." };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  if (!(await ensureDisplayName(s.supabase, s.userId, displayName))) return { ok: false, message: NEED_NAME };
  const { error } = await s.supabase.from("replies").insert({ thought_id: thoughtId, body });
  if (error) return { ok: false, message: GENERIC_ERROR };
  refreshAll();
  return { ok: true };
}

export async function deleteReply(replyId: string): Promise<Result> {
  if (!uuid.safeParse(replyId).success) return { ok: false, message: GENERIC_ERROR };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const { data, error } = await s.supabase.from("replies").update({ deleted_at: new Date().toISOString() }).eq("id", replyId).is("deleted_at", null).select("id");
  if (error || !data?.length) return { ok: false, message: GENERIC_ERROR };
  refreshAll();
  return { ok: true };
}

/** Report: stored for manual founder review; nothing is hidden automatically (D33). */
export async function report(targetType: "thought" | "reply", targetId: string, reason?: string): Promise<Result> {
  if ((targetType !== "thought" && targetType !== "reply") || !uuid.safeParse(targetId).success) return { ok: false, message: GENERIC_ERROR };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const cleaned = reason?.trim().slice(0, 1000) || null;
  const { error } = await s.supabase.from("reports").insert({ target_type: targetType, target_id: targetId, reason: cleaned });
  if (error) return { ok: false, message: GENERIC_ERROR };
  return { ok: true };
}

// ---------- You: name, avatar, account (PRODUCT §11, D22, D60) ----------

export async function updateDisplayName(raw: string): Promise<Result> {
  const name = cleanDisplayName(raw);
  if (!name) return { ok: false, message: "Use 1 to 40 characters." };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  const { error } = await s.supabase.from("profiles").update({ display_name: name }).eq("id", s.userId);
  if (error) return { ok: false, message: GENERIC_ERROR };
  refreshAll();
  return { ok: true };
}

const AVATAR_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function clearAvatarFiles(userId: string) {
  const admin = createAdminClient();
  const { data: files } = await admin.storage.from("avatars").list(userId);
  if (files?.length) await admin.storage.from("avatars").remove(files.map((f) => `${userId}/${f.name}`));
}

/** Optional avatar (D22), resized in the browser first. Stored as avatars/{user_id}/… (public read). */
export async function uploadAvatar(form: FormData): Promise<Result> {
  const file = form.get("avatar");
  if (!(file instanceof File) || !AVATAR_TYPES[file.type] || file.size > 900_000) return { ok: false, message: "Choose a JPEG, PNG or WebP image." };
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  try {
    await clearAvatarFiles(s.userId);
    const path = `${s.userId}/avatar-${Date.now()}.${AVATAR_TYPES[file.type]}`;
    const admin = createAdminClient();
    const { error } = await admin.storage.from("avatars").upload(path, file, { contentType: file.type, upsert: false });
    if (error) return { ok: false, message: GENERIC_ERROR };
    const url = admin.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    const { error: e2 } = await s.supabase.from("profiles").update({ avatar_url: url }).eq("id", s.userId);
    if (e2) return { ok: false, message: GENERIC_ERROR };
  } catch {
    return { ok: false, message: GENERIC_ERROR };
  }
  refreshAll();
  return { ok: true };
}

export async function removeAvatar(): Promise<Result> {
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  try {
    await clearAvatarFiles(s.userId);
  } catch {
    return { ok: false, message: GENERIC_ERROR };
  }
  await s.supabase.from("profiles").update({ avatar_url: null }).eq("id", s.userId);
  refreshAll();
  return { ok: true };
}

/**
 * Delete account (D60): the database function removes the reader's own content (Thoughts become
 * content-free tombstones so others' replies stay hidden-but-stored), then the auth user. The avatar
 * file is removed here so no public image is left behind.
 */
export async function deleteAccount(): Promise<Result> {
  const s = await session();
  if (!s) return { ok: false, message: SESSION_ENDED };
  try {
    await clearAvatarFiles(s.userId);
  } catch {
    return { ok: false, message: "Couldn't remove your photo. Nothing was deleted; please try again." };
  }
  const { error } = await s.supabase.rpc("delete_my_account");
  if (error) return { ok: false, message: GENERIC_ERROR };
  await s.supabase.auth.signOut().catch(() => undefined);
  redirect("/welcome");
}
