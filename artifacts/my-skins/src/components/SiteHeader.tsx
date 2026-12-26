import { Link } from "wouter";
import { detectSiteLang, siteCopy } from "@/lib/site-copy";

export function SiteHeader() {
  const t = siteCopy[detectSiteLang()];
  return (
    <header className="border-b border-slate-800 bg-slate-950/90">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-semibold tracking-tight text-white">My Skins</Link>
        <nav className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
          <Link href="/studio">{t.navStudio}</Link>
          <Link href="/pricing">{t.navPricing}</Link>
          <Link href="/account">{t.navAccount}</Link>
          <Link href="/terms">{t.navTerms}</Link>
          <Link href="/privacy">{t.navPrivacy}</Link>
          <Link href="/contact">{t.navContact}</Link>
          <a className="rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950" href="/api/auth/roblox/login?returnTo=/">{t.login}</a>
        </nav>
      </div>
    </header>
  );
}
