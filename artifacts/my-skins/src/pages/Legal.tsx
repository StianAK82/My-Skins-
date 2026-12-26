import { SiteHeader } from "@/components/SiteHeader";
import { detectSiteLang, siteCopy } from "@/lib/site-copy";

export function TermsPage() {
  const t = siteCopy[detectSiteLang()];
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold">{t.termsTitle}</h1>
        <p className="mt-4 text-slate-300">{t.termsBody}</p>
      </main>
    </div>
  );
}

export function PrivacyPage() {
  const t = siteCopy[detectSiteLang()];
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold">{t.privacyTitle}</h1>
        <p className="mt-4 text-slate-300">{t.privacyBody}</p>
      </main>
    </div>
  );
}
