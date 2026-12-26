import { lazy, Suspense, useMemo, useState } from "react";
import { Link } from "wouter";
import { BootErrorBoundary } from "@/components/BootErrorBoundary";

const AvatarPreview = lazy(() => import("@/components/editor/AvatarPreview").then((mod) => ({ default: mod.AvatarPreview })));
import { SiteHeader } from "@/components/SiteHeader";
import { detectSiteLang, siteCopy } from "@/lib/site-copy";
import { toPreviewSceneSpec, universalOutfitSpecSchema, type UniversalOutfitSpec } from "@/lib/ai/universal-outfit";

const IDEAS = [
  { emoji: "🏍️", label: { en: "Moto shirt", no: "Motorsykkel", es: "Moto" }, prompt: "a blue and black motorcycle classic shirt with clean stripes" },
  { emoji: "👖", label: { en: "Jeans", no: "Jeans", es: "Vaqueros" }, prompt: "dark green jeans classic pants with simple seams" },
  { emoji: "🧥", label: { en: "Jacket", no: "Jakke", es: "Chaqueta" }, prompt: "a denim jacket over a white hoodie classic shirt" },
  { emoji: "💇", label: { en: "Hair", no: "Hår", es: "Pelo" }, prompt: "long wavy hair and a beanie" },
  { emoji: "🎒", label: { en: "Back item", no: "Rygg", es: "Espalda" }, prompt: "a small cape and backpack on the back" },
  { emoji: "👟", label: { en: "Outfit", no: "Antrekk", es: "Conjunto" }, prompt: "black jeans with white shoes and a striped shirt" },
];

export default function KidCreate() {
  const lang = detectSiteLang();
  const t = siteCopy[lang];
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [spec, setSpec] = useState<UniversalOutfitSpec | null>(null);
  const preview = useMemo(() => (spec ? toPreviewSceneSpec(spec) : null), [spec]);

  const generate = async (text: string) => {
    const used = text.trim();
    if (!used || busy) return;
    setBusy(true);
    setError("");
    try {
      await fetch("/api/auth/demo", { method: "POST", credentials: "include" }).catch(() => undefined);
      const generationId = crypto.randomUUID();
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: used,
          itemType: "classic_shirt",
          style: "kid",
          theme: used,
          clientRequestId: crypto.randomUUID(),
          generationId,
          idempotencyKey: crypto.randomUUID(),
          requestedMode: "3D",
        }),
      });
      if (response.status === 401) {
        window.location.href = "/api/auth/roblox/login?returnTo=/";
        return;
      }
      const data = await response.json();
      if (!response.ok) {
        setError(data.message ?? t.signInRequired);
        return;
      }
      const next = universalOutfitSpecSchema.parse({ ...data.outfitSpec, creativeDirection: data.creativeDirection });
      setSpec(next);
      const shirt = next.items.find((item) => item.category === "top" || item.category === "one_piece");
      const pants = next.items.find((item) => item.category === "bottom");
      const hair = next.items.find((item) => item.category === "hair");
      sessionStorage.setItem("myskins-edit-look", JSON.stringify({
        shirtColor: shirt?.colors[0] ?? "#2563eb",
        pantsColor: pants?.colors[0] ?? shirt?.colors[0] ?? "#1e293b",
        hairColor: hair?.colors[0] ?? "#111111",
        hairStyle: hair?.kind === "long_hair" ? "long" : "short",
      }));
    } catch {
      setError(lang === "no" ? "Noe gikk galt. Prøv igjen." : lang === "es" ? "Algo salió mal. Inténtalo otra vez." : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const uploadable = spec?.items.filter((item) => item.exportCapability !== "none") ?? [];
  const previewOnly = spec?.items.filter((item) => item.exportCapability === "none") ?? [];

  return (
    <div className="min-h-screen bg-[#080e1a] text-slate-100">
      <SiteHeader />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
        <h1 className="text-center text-4xl font-black tracking-tight sm:text-5xl">
          {lang === "no" ? "Hva vil du lage?" : lang === "es" ? "¿Qué quieres crear?" : "What do you want to make?"}
        </h1>
        <p className="text-center text-lg text-slate-300">
          {lang === "no" ? "Skriv en idé. Vi lager klær, hår og tilbehør." : lang === "es" ? "Escribe una idea. Creamos ropa, pelo y accesorios." : "Type an idea. We make clothes, hair, and accessories."}
        </p>
        <textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={lang === "no" ? " for eksempel: en blå dragehettegenser" : lang === "es" ? "por ejemplo: una sudadera de dragón azul" : "for example: a blue dragon hoodie"}
          className="min-h-28 w-full rounded-3xl border-2 border-emerald-400/40 bg-slate-900 px-5 py-4 text-xl outline-none focus:border-emerald-400"
        />
        <button
          type="button"
          disabled={busy || !prompt.trim()}
          onClick={() => void generate(prompt)}
          className="h-16 rounded-3xl bg-emerald-400 text-2xl font-black text-slate-950 disabled:opacity-40"
        >
          {busy ? (lang === "no" ? "Lager…" : lang === "es" ? "Creando…" : "Making…") : lang === "no" ? "Lag det!" : lang === "es" ? "¡Hazlo!" : "Make it!"}
        </button>
        <div className="grid grid-cols-3 gap-3">
          {IDEAS.map((idea) => (
            <button
              key={idea.prompt}
              type="button"
              disabled={busy}
              onClick={() => {
                setPrompt(idea.prompt);
                void generate(idea.prompt);
              }}
              className="rounded-3xl border-2 border-slate-700 bg-slate-900 py-4 text-center"
            >
              <div className="text-3xl">{idea.emoji}</div>
              <div className="mt-1 text-sm font-bold">{idea.label[lang]}</div>
            </button>
          ))}
        </div>
        {error ? <p className="text-center text-red-400">{error}</p> : null}
        <div className="h-[420px] overflow-hidden rounded-3xl border border-slate-800">
          <BootErrorBoundary>
            <Suspense fallback={<p className="p-6 text-center text-slate-300">Loading the preview…</p>}>
              <AvatarPreview previewMode="avatar" itemType="shirt" studioMode animated previewScene={preview} />
            </Suspense>
          </BootErrorBoundary>
        </div>
        {spec ? (
          <section className="space-y-3 rounded-3xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="text-xl font-bold">{lang === "no" ? "Dette laget vi" : lang === "es" ? "Esto hicimos" : "Here is your look"}</h2>
            {uploadable.length > 0 ? (
              <p className="text-sm text-emerald-300">
                {lang === "no" ? "Kan lastes opp:" : lang === "es" ? "Se puede subir:" : "Can upload:"}{" "}
                {uploadable.map((item) => item.label).join(", ")}
              </p>
            ) : null}
            {previewOnly.length > 0 ? (
              <p className="text-sm text-sky-300">
                {lang === "no" ? "Bare forhåndsvisning, lastes ikke opp:" : lang === "es" ? "Solo vista previa, no se sube:" : "Preview only, not uploaded:"}{" "}
                {previewOnly.map((item) => item.label).join(", ")}
              </p>
            ) : null}
            <p className="text-xs text-slate-400">{t.robloxNote}</p>
            <p className="text-xs text-amber-200">
              To sell on Roblox, a parent needs ID verification or a linked parent account, 80 Robux to upload, a publishing advance, 2-step verification, and Plus or Premium to keep it on sale. Kids should ask a grown-up.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="rounded-2xl bg-emerald-400 px-4 py-3 font-bold text-slate-950"
                onClick={async () => {
                  const canvas = document.createElement("canvas");
                  canvas.width = 585;
                  canvas.height = 559;
                  const ctx = canvas.getContext("2d");
                  if (!ctx) return;
                  const color = spec?.items.find((item) => item.colors[0])?.colors[0] ?? "#2563eb";
                  const panels = [
                    [231, 8, 128, 64], [165, 74, 64, 128], [231, 74, 128, 128], [361, 74, 64, 128], [427, 74, 128, 128], [231, 204, 128, 64],
                    [217, 289, 64, 64], [19, 355, 64, 128], [85, 355, 64, 128], [151, 355, 64, 128], [217, 355, 64, 128], [217, 485, 64, 64],
                    [308, 289, 64, 64], [308, 355, 64, 128], [374, 355, 64, 128], [440, 355, 64, 128], [506, 355, 64, 128], [308, 485, 64, 64],
                  ];
                  ctx.clearRect(0, 0, 585, 559);
                  ctx.fillStyle = color;
                  for (const [x, y, w, h] of panels) ctx.fillRect(x, y, w, h);
                  const pngDataUrl = canvas.toDataURL("image/png");
                  await fetch("/api/auth/demo", { method: "POST", credentials: "include" }).catch(() => undefined);
                  const res = await fetch("/api/auth/roblox/upload", {
                    method: "POST",
                    credentials: "include",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ type: "shirt", name: "My Skins shirt", pngDataUrl }),
                  });
                  const data = await res.json();
                  setError(data.message ?? data.error ?? "");
                }}
              >
                {lang === "no" ? "Send til Roblox" : lang === "es" ? "Enviar a Roblox" : "Send to my Roblox"}
              </button>
              <Link href="/sell" className="rounded-2xl border border-amber-300 px-4 py-3 font-bold text-amber-200">
                {lang === "no" ? "Selge på Roblox" : lang === "es" ? "Vender en Roblox" : "Sell on Roblox"}
              </Link>
              <Link href="/edit" className="rounded-2xl border border-slate-600 px-4 py-3 font-bold">
                {lang === "no" ? "Endre mer" : lang === "es" ? "Editar más" : "Edit more"}
              </Link>
              <Link href="/parent-pay" className="rounded-2xl bg-violet-400 px-4 py-3 font-bold text-slate-950">
                {lang === "no" ? "Spør en voksen" : lang === "es" ? "Pide ayuda a un adulto" : "Ask a grown-up"}
              </Link>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
