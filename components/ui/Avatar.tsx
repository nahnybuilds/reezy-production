/** A reader's avatar: their photo, or initials on pink (Figma signature / thread avatars). */
export function Avatar({ name, url, size = 20 }: { name: string; url: string | null; size?: number }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" aria-hidden width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = (parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase();
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full bg-pink font-semibold text-plum" style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.42)) }}>
      {initials}
    </span>
  );
}
