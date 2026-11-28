"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoSlot } from "@/components/brand/LogoSlot";

const TABS = [
  { href: "/", label: "Today", match: (p: string) => p === "/" },
  { href: "/books", label: "Books", match: (p: string) => p.startsWith("/books") || p.startsWith("/book/") },
  { href: "/you", label: "You", match: (p: string) => p.startsWith("/you") },
] as const;

/**
 * Figma: Nav / Tab bar (mobile) and Nav / Top bar (desktop). Text-only tabs with a short plum
 * underline (DESIGN §11). Hidden during onboarding and writing (pages simply don't render it).
 */
export function AppNav() {
  const pathname = usePathname() ?? "/";
  return (
    <>
      {/* Desktop: slim top bar, wordmark left, tabs centred (DESIGN §5). */}
      <header className="sticky top-0 z-30 hidden h-[72px] border-b border-rule bg-paper/95 backdrop-blur md:block">
        <div className="mx-auto grid h-full max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center px-20">
          <Link href="/" aria-label="Reezy, Today" className="justify-self-start">
            <LogoSlot height={24} />
          </Link>
          <nav aria-label="Main" className="flex gap-10">
            {TABS.map((t) => (
              <Tab key={t.href} href={t.href} label={t.label} active={t.match(pathname)} />
            ))}
          </nav>
          <span />
        </div>
      </header>

      {/* Mobile: bottom tab bar. */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div className="mx-auto flex h-[60px] max-w-[430px] items-stretch justify-around">
          {TABS.map((t) => (
            <Tab key={t.href} href={t.href} label={t.label} active={t.match(pathname)} />
          ))}
        </div>
      </nav>
    </>
  );
}

function Tab({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative flex min-w-16 items-center justify-center px-2 text-body ${active ? "font-semibold text-plum" : "text-ink-muted"}`}
    >
      {label}
      {active && <span aria-hidden className="absolute bottom-3 h-0.5 w-5 rounded-full bg-plum md:bottom-4" />}
    </Link>
  );
}

/** Page frame for signed-in screens: room for the tab bar on mobile. */
export function AppMain({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <>
      <AppNav />
      <main className={`mx-auto flex w-full flex-col px-6 pt-14 pb-28 md:px-10 md:pt-12 md:pb-16 ${wide ? "max-w-[1040px]" : "max-w-[430px] md:max-w-reading"}`}>
        {children}
      </main>
    </>
  );
}
