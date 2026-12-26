import { useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { detectSiteLang } from "@/lib/site-copy";

const OWNER = "Stian Anderssen Karlsen";
const EMAIL_PLACEHOLDER = "CONTACT_EMAIL_TO_FILL@example.com";

function isNorwegian() {
  return detectSiteLang() === "no";
}

export function TermsPage() {
  const no = isNorwegian();
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <SiteHeader />
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-16 text-slate-300">
        <h1 className="text-3xl font-bold text-white">{no ? "Vilkår for bruk" : "Terms of use"}</h1>
        <p>{no
          ? `My Skins drives av ${OWNER} som eneste innehaver. Tjenesten lar et barn beskrive klær, en avatar eller et Roblox-produkt og se et forslag.`
          : `My Skins is operated by ${OWNER} as the sole operator. The service lets a child describe clothing, an avatar, or a Roblox product and see a suggestion.`}</p>
        <p>{no
          ? "Den første lagingen er gratis. Hver senere laging koster 1 USD og betales av en forelder eller foresatt. Roblox sine egne avgifter, blant annet 80 Robux for opplasting og 10 Robux i publiseringsforskudd, betales i Robux på brukerens egen Roblox-konto. My Skins tar ikke Robux."
          : "The first creation is free. Each later creation costs 1 USD and is paid by a parent or guardian. Roblox fees, including 80 Robux to upload and a 10 Robux publishing advance, are paid in Robux on the user’s own Roblox account. My Skins does not charge Robux."}</p>
        <p>{no
          ? "Roblox bestemmer moderering, om et produkt kan lastes opp, og om det kan selges. Et design kan bli avvist. Opplastingsavgift blir vanligvis ikke refundert."
          : "Roblox decides moderation, whether an item can be uploaded, and whether it can be sold. A design can be rejected. Upload fees are generally not refunded."}</p>
        <p>{no
          ? "Ikke bruk tjenesten til ulovlig, skadelig eller villedende innhold. Vi kan stoppe en konto som misbruker tjenesten."
          : "Do not use the service for illegal, harmful, or misleading content. We may stop an account that misuses the service."}</p>
      </main>
    </div>
  );
}

export function PrivacyPage() {
  const no = isNorwegian();
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <SiteHeader />
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-16 text-slate-300">
        <h1 className="text-3xl font-bold text-white">{no ? "Personvern" : "Privacy"}</h1>
        <p>{no
          ? `${OWNER} er behandlingsansvarlig. Vi lagrer Roblox-bruker-id, visningsnavn, prosjekter, lagingskreditter og betalingsstatus slik at studioet virker.`
          : `${OWNER} is the data controller. We store the Roblox user id, display name, projects, creation credits, and payment status so the studio can work.`}</p>
        <p>{no
          ? "Betaling skjer hos Stripe. Vi lagrer ikke kortnummer. Forelderens e-post brukes til kvittering. Beskrivelser sendes til OpenAI for å lage bildet og sjekke at det er trygt for barn."
          : "Payment happens at Stripe. We do not store card numbers. A parent email is used for the receipt. Descriptions are sent to OpenAI to make the image and to check that it is safe for children."}</p>
        <p>{no
          ? "Kontaktmeldinger lagres slik at vi kan svare. Vi selger ikke personopplysninger. Spørsmål kan sendes via kontaktsiden."
          : "Contact messages are stored so we can reply. We do not sell personal data. Questions can be sent from the contact page."}</p>
      </main>
    </div>
  );
}

export function ContactPage() {
  const no = isNorwegian();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <SiteHeader />
      <main className="mx-auto max-w-lg space-y-4 px-4 py-16">
        <h1 className="text-3xl font-bold">{no ? "Kontakt" : "Contact"}</h1>
        <p className="text-slate-300">{no ? `My Skins drives av ${OWNER}.` : `My Skins is operated by ${OWNER}.`}</p>
        <p className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-100">
          {no
            ? `E-post er ikke fylt inn ennå. Plassholder: ${EMAIL_PLACEHOLDER}. Bruk skjemaet under.`
            : `Email is not filled in yet. Placeholder: ${EMAIL_PLACEHOLDER}. Use the form below.`}
        </p>
        <label className="block text-sm font-semibold">{no ? "Navn" : "Name"}</label>
        <input value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3" />
        <label className="block text-sm font-semibold">{no ? "E-post" : "Email"}</label>
        <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3" />
        <label className="block text-sm font-semibold">{no ? "Melding" : "Message"}</label>
        <textarea value={message} onChange={(event) => setMessage(event.target.value)} className="min-h-32 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3" />
        <button
          type="button"
          className="w-full rounded-xl bg-emerald-500 py-3 font-bold text-slate-950"
          onClick={async () => {
            const res = await fetch("/api/contact", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name, email, message }),
            });
            setStatus(res.ok ? (no ? "Meldingen er sendt." : "Message sent.") : (no ? "Kunne ikke sende. Prøv igjen." : "Could not send. Try again."));
          }}
        >
          {no ? "Send" : "Send"}
        </button>
        {status ? <p className="text-slate-300">{status}</p> : null}
      </main>
    </div>
  );
}
