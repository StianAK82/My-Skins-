import { useEffect, useMemo, useState } from "react";
import { AvatarPreview } from "@/components/editor/AvatarPreview";
import { SiteHeader } from "@/components/SiteHeader";
import { useDesignStore } from "@/lib/editor/design-state";
import { renderDesignToCanvas } from "@/lib/editor/renderer";
import { renderPantsTexture } from "@/lib/editor/outfit";

const MATERIALS = [
  { id: "cotton", label: "Cotton", roughness: 0.85 },
  { id: "denim", label: "Denim", roughness: 0.7 },
  { id: "satin", label: "Satin", roughness: 0.35 },
] as const;

const FITS = [
  { id: "slim", label: "Slim", scale: 0.92 },
  { id: "regular", label: "Regular", scale: 1 },
  { id: "relaxed", label: "Relaxed", scale: 1.08 },
] as const;

const LOOK_KEY = "myskins-edit-look";

type SavedLook = {
  shirtColor?: string;
  pantsColor?: string;
  hairColor?: string;
  hairStyle?: "short" | "long";
};

export default function Studio() {
  const { state, setTemplate, setAvatarPatch, setBaseColor } = useDesignStore();
  const [shirtColor, setShirtColor] = useState("#2563eb");
  const [pantsColor, setPantsColor] = useState("#1e293b");
  const [hairColor, setHairColor] = useState("#111111");
  const [hairStyle, setHairStyle] = useState<"short" | "long">("short");
  const [shirtUrl, setShirtUrl] = useState("");
  const [pantsUrl, setPantsUrl] = useState("");
  const [material, setMaterial] = useState<(typeof MATERIALS)[number]["id"]>("cotton");
  const [fit, setFit] = useState<(typeof FITS)[number]["id"]>("regular");
  const [status, setStatus] = useState("Change a control and watch the avatar update.");

  const fitScale = FITS.find((item) => item.id === fit)?.scale ?? 1;
  const editingPants = state.template === "pants";
  const activeColor = editingPants ? pantsColor : shirtColor;

  useEffect(() => {
    let saved: SavedLook | null = null;
    try { saved = JSON.parse(sessionStorage.getItem(LOOK_KEY) ?? "null") as SavedLook | null; } catch { saved = null; }
    const nextShirt = saved?.shirtColor ?? "#2563eb";
    const nextPants = saved?.pantsColor ?? "#1e293b";
    const nextHair = saved?.hairColor ?? "#111111";
    const nextStyle = saved?.hairStyle === "long" ? "long" : "short";
    setShirtColor(nextShirt);
    setPantsColor(nextPants);
    setHairColor(nextHair);
    setHairStyle(nextStyle);
    setBaseColor(nextShirt);
    setAvatarPatch({
      slots: {
        hair: {
          assetId: nextStyle === "long" ? "hair_long" : "hair_short",
          color: nextHair,
          scale: 1,
          visible: true,
          offset: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
        },
      },
    });
    if (saved) setStatus("Loaded the look you just made.");
  }, [setAvatarPatch, setBaseColor]);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const shirtState = { ...state, template: "shirt" as const, baseColor: shirtColor };
    const raw = renderDesignToCanvas(shirtState, canvas, { target: "preview" });
    const image = new Image();
    image.onload = () => {
      const out = document.createElement("canvas");
      out.width = image.width;
      out.height = image.height;
      const ctx = out.getContext("2d");
      if (!ctx) { setShirtUrl(raw); return; }
      ctx.filter = material === "satin" ? "contrast(1.15) brightness(1.12)" : material === "denim" ? "contrast(1.2) saturate(0.85)" : "none";
      ctx.drawImage(image, 0, 0);
      setShirtUrl(out.toDataURL("image/png"));
    };
    image.src = raw;
    void renderPantsTexture({ base: pantsColor, accent: pantsColor }).then((url) => {
      if (material === "cotton") { setPantsUrl(url); return; }
      const pantsImage = new Image();
      pantsImage.onload = () => {
        const out = document.createElement("canvas");
        out.width = pantsImage.width;
        out.height = pantsImage.height;
        const ctx = out.getContext("2d");
        if (!ctx) { setPantsUrl(url); return; }
        ctx.filter = material === "satin" ? "contrast(1.15) brightness(1.12)" : "contrast(1.2) saturate(0.85)";
        ctx.drawImage(pantsImage, 0, 0);
        setPantsUrl(out.toDataURL("image/png"));
      };
      pantsImage.src = url;
    });
  }, [state, material, shirtColor, pantsColor]);

  const garment = useMemo(() => ({
    top: "hoodie" as const,
    bottom: "pants" as const,
    shoes: "sneakers" as const,
  }), []);

  return (
    <div className="min-h-screen bg-[#080e1a] text-slate-100">
      <SiteHeader />
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[280px_1fr]">
        <section className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900/70 p-5">
          <h1 className="text-2xl font-black">Edit more</h1>
          <p className="text-sm text-slate-400">Each control changes only the thing named on it.</p>

          <label className="block text-sm font-bold">
            Shirt or pants
            <div className="mt-2 flex gap-2">
              <button type="button" data-testid="template-shirt" className={`rounded-xl px-3 py-2 ${!editingPants ? "bg-emerald-400 text-slate-950" : "bg-slate-800"}`} onClick={() => { setTemplate("shirt"); setStatus("Now editing the shirt. Pants stay as they are."); }}>Shirt</button>
              <button type="button" data-testid="template-pants" className={`rounded-xl px-3 py-2 ${editingPants ? "bg-emerald-400 text-slate-950" : "bg-slate-800"}`} onClick={() => { setTemplate("pants"); setStatus("Now editing the pants. The shirt stays as it is."); }}>Pants</button>
            </div>
          </label>

          <label className="block text-sm font-bold">
            {editingPants ? "Pants color" : "Shirt color"}
            <input
              data-testid="control-color"
              type="color"
              value={activeColor}
              onChange={(event) => {
                const next = event.target.value;
                if (editingPants) {
                  setPantsColor(next);
                  setStatus(`Pants color is now ${next}. The shirt did not change.`);
                } else {
                  setShirtColor(next);
                  setBaseColor(next);
                  setStatus(`Shirt color is now ${next}. The pants did not change.`);
                }
              }}
              className="mt-2 h-12 w-full cursor-pointer rounded-xl bg-transparent"
            />
          </label>

          <label className="block text-sm font-bold">
            Material
            <div className="mt-2 grid grid-cols-3 gap-2">
              {MATERIALS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`material-${item.id}`}
                  className={`rounded-xl px-2 py-2 text-sm ${material === item.id ? "bg-violet-400 text-slate-950" : "bg-slate-800"}`}
                  onClick={() => { setMaterial(item.id); setStatus(`Material is ${item.label}. The fabric shine changes on the avatar.`); }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </label>

          <label className="block text-sm font-bold">
            Fit
            <div className="mt-2 grid grid-cols-3 gap-2">
              {FITS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`fit-${item.id}`}
                  className={`rounded-xl px-2 py-2 text-sm ${fit === item.id ? "bg-sky-400 text-slate-950" : "bg-slate-800"}`}
                  onClick={() => {
                    setFit(item.id);
                    setAvatarPatch({ bodyScale: { height: 1, width: item.scale, head: 1, legs: 1 } });
                    setStatus(`Fit is ${item.label}. The avatar body width changes.`);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </label>

          <label className="block text-sm font-bold">
            Hair color
            <input
              data-testid="control-hair"
              type="color"
              value={hairColor}
              onChange={(event) => {
                const next = event.target.value;
                setHairColor(next);
                setAvatarPatch({ slots: { hair: { assetId: hairStyle === "long" ? "hair_long" : "hair_short", color: next, scale: 1, visible: true, offset: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } } } });
                setStatus(`Hair color is now ${next}.`);
              }}
              className="mt-2 h-12 w-full cursor-pointer rounded-xl bg-transparent"
            />
          </label>

          <p data-testid="studio-status" className="rounded-xl bg-slate-950 p-3 text-sm text-emerald-300">{status}</p>
          <p className="text-xs text-slate-500">Material preview uses {material}. Classic Roblox shirts and pants still export as the 585×559 template.</p>
        </section>

        <section className="h-[640px] overflow-hidden rounded-3xl border border-slate-800">
          <AvatarPreview
            textureUrl={shirtUrl}
            pantsTextureUrl={pantsUrl}
            previewMode="avatar"
            itemType="shirt"
            studioMode
            animated
            avatarState={{ ...state.avatar, bodyScale: { ...state.avatar.bodyScale, width: fitScale } }}
            garment={garment}
          />
        </section>
      </main>
    </div>
  );
}
