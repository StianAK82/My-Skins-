import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { detectSiteLang, siteCopy } from "@/lib/site-copy";

export default function Account() {
  const t = siteCopy[detectSiteLang()];
  const [state, setState] = useState<any>(null);
  useEffect(() => {
    void fetch("/api/billing/state", { credentials: "include" })
      .then(async (res) => (res.ok ? res.json() : null))
      .then(setState)
      .catch(() => setState(null));
  }, []);
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold">{t.accountTitle}</h1>
        {!state ? (
          <p className="mt-4 text-slate-300">{t.signInRequired}</p>
        ) : (
          <div className="mt-6 space-y-3 text-slate-300">
            <p>Plan: {state.usage?.plan ?? "free"}</p>
            <p>AI generations left: {state.usage?.generationsRemaining ?? 0}</p>
            <p>Uploads left: {state.usage?.uploadsRemaining ?? 0}</p>
            <div className="flex gap-3">
              <button
                type="button"
                className="rounded-xl bg-emerald-500 px-4 py-2 font-semibold text-slate-950"
                onClick={async () => {
                  const res = await fetch("/api/payments/create-checkout-session", { method: "POST", credentials: "include" });
                  const data = await res.json();
                  if (data.checkoutUrl) window.location.href = data.checkoutUrl;
                }}
              >
                {t.upgrade}
              </button>
              <button
                type="button"
                className="rounded-xl border border-slate-700 px-4 py-2"
                onClick={async () => {
                  const res = await fetch("/api/payments/create-portal-session", { method: "POST", credentials: "include" });
                  const data = await res.json();
                  if (data.portalUrl) window.location.href = data.portalUrl;
                }}
              >
                {t.manageBilling}
              </button>
            </div>
            {state.demoMode ? <p className="text-amber-300">{t.demoBanner}</p> : null}
          </div>
        )}
      </main>
    </div>
  );
}
