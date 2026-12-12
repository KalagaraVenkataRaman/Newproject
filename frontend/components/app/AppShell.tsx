"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, ChevronDown, Home, LayoutDashboard, LogOut, ScanSearch, UserRound } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { NotificationsMenu } from "@/components/app/NotificationsMenu";
import { initials, useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const APP_NAV = [
  { href: "/dashboard", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/detect", label: "Detect disease", short: "Detect", icon: ScanSearch },
  { href: "/crops", label: "Crop library", short: "Crops", icon: BookOpen },
  { href: "/profile", label: "My profile", short: "Profile", icon: UserRound },
];

function UserMenu() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-forest-50">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-forest-800 text-sm font-bold text-white">{initials(user)}</span>
        <span className="hidden max-w-32 truncate text-sm font-semibold text-forest-950 sm:block">{user?.full_name}</span>
        <ChevronDown className="hidden h-4 w-4 text-ink-muted sm:block" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }}
            className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-2xl border border-line bg-surface shadow-lift">
            <div className="border-b border-line px-4 py-3">
              <p className="truncate font-semibold text-forest-950">{user?.full_name}</p>
              <p className="truncate text-sm text-ink-muted">{user?.email}</p>
            </div>
            <div className="p-1.5">
              <Link role="menuitem" href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-forest-50">
                <UserRound className="h-4 w-4 text-ink-muted" /> My profile
              </Link>
              <Link role="menuitem" href="/" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-forest-50">
                <Home className="h-4 w-4 text-ink-muted" /> Home page
              </Link>
              <button role="menuitem" onClick={() => { logout(); router.replace("/login"); }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-danger-600 hover:bg-danger-50">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const router = useRouter();
  const current = APP_NAV.find((n) => pathname.startsWith(n.href));

  return (
    <div className="min-h-dvh bg-canvas">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col bg-forest-950 text-forest-100 lg:flex">
        <div className="relative flex h-full flex-col overflow-hidden px-4 py-6">
          <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-leaf-500/15 blur-3xl" aria-hidden />
          <Link href="/dashboard" className="relative mb-10 px-2"><Logo tone="light" /></Link>
          <nav className="relative space-y-1" aria-label="App">
            {APP_NAV.map(({ href, label, icon: Icon }) => {
              const active = pathname.startsWith(href);
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined}
                  className={cn("group relative flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium transition-colors",
                    active ? "bg-white/10 text-white" : "text-forest-300 hover:bg-white/5 hover:text-white")}>
                  {active && <motion.span layoutId="nav-pill" className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-leaf-400" />}
                  <Icon className={cn("h-5 w-5", active ? "text-leaf-400" : "text-forest-400 group-hover:text-forest-200")} />
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="relative mt-auto space-y-4">
            <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <p className="text-sm font-semibold text-white">Need help now?</p>
              <p className="mt-1 text-xs leading-relaxed text-forest-300">Kisan Call Centre, toll-free in your language.</p>
              <a href="tel:18001801551" className="mt-2 inline-block text-sm font-bold text-leaf-300 hover:text-leaf-100">1800-180-1551</a>
            </div>
            <button onClick={() => { logout(); router.replace("/login"); }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-forest-300 hover:bg-white/5 hover:text-white">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[264px]">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-line/70 bg-canvas/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Link href="/dashboard" className="lg:hidden" aria-label="Dashboard"><Logo /></Link>
              <p className="hidden text-sm font-semibold text-ink-muted lg:block">{current?.label}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <NotificationsMenu />
              {user && <UserMenu />}
            </div>
          </div>
        </header>

        <main id="main" className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-16 lg:pt-8">{children}</main>
      </div>

      {/* Mobile bottom tabs */}
      <nav aria-label="App" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <div className="grid grid-cols-4">
          {APP_NAV.map(({ href, short, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={cn("flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold", active ? "text-forest-800" : "text-ink-muted")}>
                <span className={cn("grid h-8 w-14 place-items-center rounded-full transition-colors", active && "bg-forest-100")}>
                  <Icon className="h-5 w-5" />
                </span>
                {short}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
