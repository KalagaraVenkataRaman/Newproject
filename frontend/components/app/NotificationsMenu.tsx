"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, BellOff, CheckCheck } from "lucide-react";
import { Spinner } from "@/components/ui";
import { cn } from "@/lib/utils";
import { api } from "@/services/api";
import type { NotificationItem } from "@/types";

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export const NOTIFICATIONS_CHANGED = "agrismart:notifications-changed";

export function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [error, setError] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    api.notifications().then((n) => { setItems(n); setError(false); }).catch(() => setError(true));
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, load);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  const unread = items?.filter((n) => !n.read_at).length ?? 0;

  async function markAll() {
    await api.markAllRead();
    setItems((xs) => xs?.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })) ?? null);
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
  }

  async function openItem(n: NotificationItem) {
    if (!n.read_at) {
      await api.markRead(n.id).catch(() => {});
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    }
    setOpen(false);
  }

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative grid h-10 w-10 place-items-center rounded-full text-forest-800 transition-colors hover:bg-forest-50">
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger-600 px-1 text-[10px] font-bold text-white ring-2 ring-canvas">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="dialog" aria-label="Notifications"
            initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }}
            className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-line bg-surface shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="font-semibold text-forest-950">Notifications</p>
              {unread > 0 && (
                <button onClick={markAll} className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-700 hover:text-forest-900">
                  <CheckCheck className="h-4 w-4" /> Mark all read
                </button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto">
              {error ? (
                <p className="p-6 text-center text-sm text-ink-muted">Couldn&apos;t load notifications.</p>
              ) : items === null ? (
                <div className="grid place-items-center p-8"><Spinner /></div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-ink-muted">
                  <BellOff className="h-6 w-6" /> You&apos;re all caught up.
                </div>
              ) : (
                items.map((n) => {
                  const body = (
                    <div className={cn("flex gap-3 px-4 py-3.5 transition-colors hover:bg-forest-50/70", !n.read_at && "bg-leaf-100/40")}>
                      <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-leaf-500")} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-forest-950">{n.title}</p>
                        {n.body && <p className="mt-0.5 text-sm text-ink-muted">{n.body}</p>}
                        <p className="mt-1 text-xs text-ink-muted/80">{timeAgo(n.created_at)}</p>
                      </div>
                    </div>
                  );
                  return n.link ? (
                    <Link key={n.id} href={n.link} onClick={() => openItem(n)} className="block border-b border-line/60 last:border-0">{body}</Link>
                  ) : (
                    <button key={n.id} onClick={() => openItem(n)} className="block w-full border-b border-line/60 text-left last:border-0">{body}</button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
