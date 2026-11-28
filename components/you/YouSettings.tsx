"use client";

import Link from "next/link";
import { useId, useRef, useState, useTransition } from "react";
import { signOut } from "@/app/actions/reading";
import { deleteAccount, removeAvatar, updateDisplayName, uploadAvatar } from "@/app/actions/social";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";

/** Resize to a 512px JPEG in the browser before upload (keeps uploads small and strips metadata). */
async function toAvatarJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const size = Math.min(512, Math.max(bitmap.width, bitmap.height));
  const scale = size / Math.max(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.85));
}

/** Settings as a collapsed inline section on You (DESIGN §2): name, avatar, sign out, delete account. */
export function YouSettings({ name, email, avatarUrl }: { name: string | null; email: string | null; avatarUrl: string | null }) {
  const [draft, setDraft] = useState(name ?? "");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const nameId = useId();

  function run(action: () => Promise<{ ok: boolean; message?: string }>, okText: string) {
    setMsg(null);
    startTransition(async () => {
      const res = await action();
      setMsg(res.ok ? { kind: "ok", text: okText } : { kind: "err", text: res.message ?? "Something went wrong. Please try again." });
    });
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setMsg({ kind: "err", text: "Choose an image." });
    let blob: Blob;
    try {
      blob = await toAvatarJpeg(file);
    } catch {
      return setMsg({ kind: "err", text: "Couldn't read that image. Try a JPEG or PNG." });
    }
    const form = new FormData();
    form.append("avatar", new File([blob], "avatar.jpg", { type: "image/jpeg" }));
    run(() => uploadAvatar(form), "Photo updated.");
  }

  return (
    <div className="mt-4 flex flex-col gap-6">
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateDisplayName(draft), "Name saved.");
        }}
      >
        <label htmlFor={nameId} className="text-label text-ink-muted">Display name (shown on Thoughts you share)</label>
        <div className="flex gap-2">
          <input
            id={nameId}
            value={draft}
            maxLength={40}
            onChange={(e) => setDraft(e.target.value)}
            autoComplete="name"
            className="h-11 min-w-0 flex-1 rounded-[12px] border border-rule bg-surface px-3 text-body focus:border-plum focus:outline-none focus:ring-2 focus:ring-plum"
          />
          <Button size="sm" type="submit" className="px-5" disabled={pending || !draft.trim() || draft.trim() === (name ?? "")}>Save</Button>
        </div>
      </form>

      <div className="flex items-center gap-3">
        <Avatar name={name ?? email ?? "?"} url={avatarUrl} size={44} />
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a photo" onChange={(e) => onFile(e.target.files?.[0])} />
        <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()} disabled={pending}>{avatarUrl ? "Change photo" : "Add a photo"}</Button>
        {avatarUrl && <Button size="sm" variant="quiet" onClick={() => run(removeAvatar, "Photo removed.")} disabled={pending}>Remove</Button>}
      </div>

      {msg && <p role={msg.kind === "err" ? "alert" : "status"} className={`text-label ${msg.kind === "err" ? "text-danger" : "text-ink-muted"}`}>{msg.text}</p>}

      <div className="flex flex-col items-start gap-3 border-t border-rule pt-5">
        {email && <p className="text-label text-ink-muted">Signed in as {email}</p>}
        <form action={signOut}>
          <Button type="submit" variant="secondary" size="sm">Sign out</Button>
        </form>
        <Button variant="danger" size="sm" className="!px-0" onClick={() => setConfirmDelete(true)}>Delete account</Button>
        <p className="flex gap-4 text-label text-ink-muted">
          <Link href="/terms" className="underline underline-offset-2">Terms of Service</Link>
          <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>
          <a href="mailto:info@reezy.me" className="underline underline-offset-2">info@reezy.me</a>
        </p>
      </div>

      {confirmDelete && (
        <Sheet open label="Delete your account?" onClose={() => setConfirmDelete(false)}>
          <div className="flex flex-col gap-3">
            <h2 className="text-title">Delete your account?</h2>
            <p className="text-body text-ink-muted">
              This permanently deletes your books, progress, Thoughts, replies, likes and photo, and signs you out. It can&rsquo;t be undone.
            </p>
            {msg?.kind === "err" && <p role="alert" className="text-label text-danger">{msg.text}</p>}
            <div className="mt-2 flex justify-end gap-1">
              <Button variant="quiet" size="sm" onClick={() => setConfirmDelete(false)} disabled={pending}>Keep my account</Button>
              <Button variant="danger" size="sm" disabled={pending} onClick={() => run(deleteAccount, "")}>{pending ? "Deleting…" : "Delete account"}</Button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
