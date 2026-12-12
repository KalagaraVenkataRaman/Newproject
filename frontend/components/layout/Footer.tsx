import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { Container } from "@/components/layout/Container";
import { AI_DISCLAIMER } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="bg-forest-950 text-forest-200">
      <Container className="grid gap-10 py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo tone="light" showTagline />
          <p className="max-w-sm text-sm leading-relaxed text-forest-300">{AI_DISCLAIMER}</p>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold text-white">Platform</p>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="hover:text-white" href="/#features">Features</Link></li>
            <li><Link className="hover:text-white" href="/#how-it-works">How it works</Link></li>
            <li><Link className="hover:text-white" href="/#crops">Supported crops</Link></li>
            <li><Link className="hover:text-white" href="/#faq">FAQ</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold text-white">Account</p>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="hover:text-white" href="/register">Create account</Link></li>
            <li><Link className="hover:text-white" href="/login">Sign in</Link></li>
            <li><Link className="hover:text-white" href="/forgot-password">Reset password</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold text-white">Need urgent help?</p>
          <p className="text-sm leading-relaxed text-forest-300">
            Kisan Call Centre
            <br />
            <a className="text-base font-semibold text-leaf-300 hover:text-leaf-100" href="tel:18001801551">1800-180-1551</a>
            <br />
            Toll-free, in local languages.
          </p>
        </div>
      </Container>
      <div className="border-t border-white/10">
        <Container className="flex flex-col justify-between gap-2 py-5 text-xs text-forest-400 sm:flex-row">
          <span>© {new Date().getFullYear()} AgriSmart AI</span>
          <Link href="/design" className="hover:text-forest-200">Design system</Link>
        </Container>
      </div>
    </footer>
  );
}
