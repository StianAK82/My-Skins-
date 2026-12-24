import { useEffect, useState } from "react";
import { Link } from "wouter";
import { SiteHeader } from "@/components/SiteHeader";
import { detectSiteLang, siteCopy } from "@/lib/site-copy";

type Catalog = {
  demoMode: boolean;
  paymentsReady?: boolean;
  plans: Array<{ id: string; name: string; priceNok: number; generationsPerMonth: number; uploadsPerMonth: number }>;
};

export default function Pricing() {
  const t = siteCopy[detectSiteLang()];
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  useEffect(() => {
    void fetch("/api/billing/catalog").then((res) => res.json()).then(setCatalog).catch(() => undefined);
  }, []);
  const premium = catalog?.plans.find((plan) => plan.id === "premium");
  const paymentsReady = catalog?.paymentsReady === true;
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <SiteHeader />
      <main className="mx-auto grid max-w-4xl gap-6 px-4 py-16 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
          <h1 className="text-2xl font-bold">{t.freeTitle}</h1>
          <p className="mt-2 text-3xl font-semibold">0 NOK</p>
          <p className="mt-4 text-slate-300">{t.freeBody}</p>
        </section>
        <section className="rounded-2xl border border-emerald-500/40 bg-slate-900/70 p-6">
          <h2 className="text-2xl font-bold">{t.premiumTitle}</h2>
          <p className="mt-2 text-3xl font-semibold">{premium?.priceNok ?? 99} NOK <span className="text-base font-normal text-slate-400">{t.month}</span></p>
          <p className="mt-4 text-slate-300">{t.premiumBody}</p>
          {paymentsReady ? (
            <Link href="/parent-pay" className="mt-6 inline-flex rounded-xl bg-emerald-500 px-4 py-2 font-semibold text-slate-950">
              {t.upgrade}
            </Link>
          ) : (
            <div className="mt-6 rounded-xl border border-amber-400/40 bg-amber-400/10 p-4">
              <p className="font-semibold text-amber-200">{t.premiumSoon}</p>
              <p className="mt-2 text-sm text-amber-100/90">{t.premiumSoonBody}</p>
            </div>
          )}
        </section>
        <p className="md:col-span-2 text-sm text-slate-400">{t.robloxNote}</p>
        {catalog?.demoMode ? <p className="md:col-span-2 text-sm text-amber-300">{t.demoBanner}</p> : null}
      </main>
    </div>
  );
}
