"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, LayoutDashboard, Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Container } from "@/components/layout/Container";
import { ButtonLink } from "@/components/ui";
import { useDisclosure } from "@/hooks/useDisclosure";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/#features", label: "Features" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#crops", label: "Crops" },
  { href: "/#faq", label: "FAQ" },
];

export function Navbar() {
  const menu = useDisclosure();
  const { status } = useAuth();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const authed = status === "authenticated";

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-[background-color,box-shadow] duration-300",
        scrolled || menu.isOpen ? "bg-forest-950/95 shadow-[0_1px_0_rgb(255_255_255/0.06)] backdrop-blur" : "bg-forest-950",
      )}
    >
      <Container className="flex h-16 items-center justify-between gap-6">
        <Link href="/" className="rounded-lg" aria-label="AgriSmart AI home" onClick={menu.close}>
          <Logo tone="light" />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-forest-200 transition-colors hover:bg-white/5 hover:text-white">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {status === "loading" ? (
            <div className="h-9 w-40" />
          ) : authed ? (
            <ButtonLink href="/dashboard" variant="accent" size="sm" leftIcon={<LayoutDashboard className="h-4 w-4" />}>
              Open dashboard
            </ButtonLink>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-forest-100 hover:text-white">Sign in</Link>
              <ButtonLink href="/register" variant="accent" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Get started free
              </ButtonLink>
            </>
          )}
        </div>

        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-xl text-white hover:bg-white/10 md:hidden"
          aria-expanded={menu.isOpen}
          aria-controls="mobile-nav"
          aria-label={menu.isOpen ? "Close menu" : "Open menu"}
          onClick={menu.toggle}
        >
          {menu.isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </Container>

      <AnimatePresence>
        {menu.isOpen && (
          <motion.nav
            id="mobile-nav" aria-label="Mobile"
            initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-white/10 md:hidden"
          >
            <Container className="flex flex-col gap-1 py-4">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} onClick={menu.close}
                  className="rounded-lg px-3 py-3 text-base font-medium text-forest-100 hover:bg-white/10 hover:text-white">
                  {item.label}
                </Link>
              ))}
              <div className="mt-3 grid gap-2 border-t border-white/10 pt-4">
                {authed ? (
                  <ButtonLink href="/dashboard" variant="accent" onClick={menu.close}>Open dashboard</ButtonLink>
                ) : (
                  <>
                    <ButtonLink href="/register" variant="accent" onClick={menu.close}>Get started free</ButtonLink>
                    <ButtonLink href="/login" variant="outline" onClick={menu.close}
                      className="border-white/20 bg-transparent text-white hover:bg-white/10">Sign in</ButtonLink>
                  </>
                )}
              </div>
            </Container>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
