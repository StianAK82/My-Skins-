import { Link } from "wouter";
import { SiteHeader } from "@/components/SiteHeader";
import { detectSiteLang, siteCopy } from "@/lib/site-copy";

export default function Landing() {
  const t = siteCopy[detectSiteLang()];
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <SiteHeader />
      <main className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-16">
        <p className="text-sm uppercase tracking-[0.2em] text-emerald-400">Roblox clothing studio</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t.heroTitle}</h1>
        <p className="max-w-2xl text-lg text-slate-300">{t.heroBody}</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/studio" className="rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-slate-950">{t.cta}</Link>
          <Link href="/pricing" className="rounded-xl border border-slate-700 px-5 py-3 font-semibold">{t.pricingCta}</Link>
        </div>
        <p className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-400">{t.robloxNote}</p>
      </main>
    </div>
  );
}
