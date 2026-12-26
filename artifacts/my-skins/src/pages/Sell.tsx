import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";

type Rules = {
  uploadFeeRobux: number;
  classicPublishAdvanceRobux: number;
  minAgeForIdVerification: number;
  classicsHandoffUrl: string;
  notes: string[];
};

export default function Sell() {
  const [rules, setRules] = useState<Rules | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    void fetch("/api/roblox/selling-rules").then((res) => res.json()).then(setRules).catch(() => undefined);
  }, []);
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <SiteHeader />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-12">
        <h1 className="text-3xl font-black">Sell on Roblox</h1>
        <p className="text-slate-300">A grown-up does this part. My Skins can send a design toward the creator’s Roblox account. Roblox decides moderation, fees, and whether it can go on sale.</p>
        <ol className="list-decimal space-y-2 pl-5 text-slate-200">
          <li>Create the item in My Skins.</li>
          <li>Send it to the signed-in Roblox account.</li>
          <li>A parent opens Creator Hub, submits the classic shirt or pants, and waits for moderation.</li>
          <li>After approval, the parent can publish it and set a price.</li>
        </ol>
        {rules ? (
          <ul className="space-y-1 rounded-2xl border border-slate-800 bg-slate-900 p-4 text-sm text-slate-300">
            <li>Upload fee: {rules.uploadFeeRobux} Robux per item.</li>
            <li>Classic publishing advance: {rules.classicPublishAdvanceRobux} Robux.</li>
            <li>ID verification is for people {rules.minAgeForIdVerification}+, or a linked parent account.</li>
            <li>Publishing needs 2-step verification.</li>
            <li>Keeping an item on sale needs Roblox Plus or Premium 1000/2200.</li>
            {rules.notes.map((note) => <li key={note}>{note}</li>)}
          </ul>
        ) : null}
        <button
          type="button"
          className="rounded-2xl bg-amber-300 px-4 py-3 font-bold text-slate-950"
          onClick={async () => {
            await fetch("/api/auth/demo", { method: "POST", credentials: "include" }).catch(() => undefined);
            const res = await fetch("/api/roblox/publish", {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ parentConfirmed: true, assetId: "demo-shirt", priceInRobux: 5 }),
            });
            const data = await res.json();
            setMessage(data.message ?? data.error ?? "Could not publish.");
            if (data.handoffUrl) window.open(data.handoffUrl, "_blank", "noopener");
          }}
        >
          Parent: continue to Creator Hub
        </button>
        {message ? <p className="text-emerald-300">{message}</p> : null}
      </main>
    </div>
  );
}
