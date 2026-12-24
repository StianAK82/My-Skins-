import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { detectSiteLang, siteCopy } from "@/lib/site-copy";

export default function ParentPay() {
  const t = siteCopy[detectSiteLang()];
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [paymentsReady, setPaymentsReady] = useState<boolean | null>(null);
  useEffect(() => {
    void fetch("/api/billing/catalog")
      .then((res) => res.json())
      .then((catalog: { paymentsReady?: boolean }) => setPaymentsReady(catalog.paymentsReady === true))
      .catch(() => setPaymentsReady(false));
  }, []);
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <SiteHeader />
      <main className="mx-auto max-w-lg px-4 py-16">
        <h1 className="text-3xl font-bold">{paymentsReady ? t.upgrade : t.premiumSoon}</h1>
        {paymentsReady === false ? (
          <p className="mt-3 text-slate-300">{t.premiumSoonBody}</p>
        ) : (
          <>
            <p className="mt-3 text-slate-300">{t.parentPayBody}</p>
            <label className="mt-6 block text-sm font-semibold">{t.parentEmail}</label>
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3"
              placeholder="parent@example.com"
            />
            <button
              type="button"
              className="mt-4 w-full rounded-xl bg-emerald-500 py-3 font-bold text-slate-950"
              onClick={async () => {
                await fetch("/api/auth/demo", { method: "POST", credentials: "include" }).catch(() => undefined);
                const res = await fetch("/api/payments/create-checkout-session", {
                  method: "POST",
                  credentials: "include",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ parentEmail: email }),
                });
                const data = await res.json();
                if (data.checkoutUrl) window.location.href = data.checkoutUrl;
                else setMessage(data.comingSoon ? t.premiumSoonBody : (data.error ?? t.premiumSoon));
              }}
            >
              {t.continueToPayment}
            </button>
            {message ? <p className="mt-3 text-amber-300">{message}</p> : null}
          </>
        )}
        <p className="mt-6 text-sm text-slate-400">{t.demoBanner}</p>
      </main>
    </div>
  );
}
