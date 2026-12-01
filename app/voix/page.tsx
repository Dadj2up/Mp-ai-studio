"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase";
import { VOICES, LANGUAGES } from "@/lib/voices";

export default function Voix() {
  const sb = browserClient();
  const [text, setText] = useState(""); const [voice, setVoice] = useState(VOICES[0].id);
  const [language, setLanguage] = useState("fr"); const [speed, setSpeed] = useState(1);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const [url, setUrl] = useState(""); const [credits, setCredits] = useState<number | null>(null);
  const [history, setHistory] = useState<any[]>([]);

  async function load() {
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return (location.href = "/connexion");
    const { data: w } = await sb.from("wallets").select("balance").single(); setCredits(w?.balance ?? 0);
    const { data: h } = await sb.from("generations").select("id,created_at,status,input,output_path").eq("type", "voice").order("created_at", { ascending: false }).limit(10);
    setHistory(h ?? []);
  }
  useEffect(() => { load(); }, []);

  async function generate() {
    setBusy(true); setMsg(""); setUrl("");
    const { data: s } = await sb.auth.getSession();
    const res = await fetch("/api/voice/generate", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token}` }, body: JSON.stringify({ text, voice, language, speed }) });
    const j = await res.json(); setBusy(false);
    if (!res.ok) return setMsg(j.error);
    setUrl(j.url); load();
  }
  const cost = Math.ceil(text.length / 100);

  return (
    <main className="mx-auto max-w-xl px-5 py-8 space-y-4">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">Voix IA</h1>
        <span className="text-sm text-slate-400">{credits ?? "…"} crédits</span>
      </header>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={2500} placeholder="Écrivez le texte à transformer en voix"
        className="w-full rounded-xl bg-panel border border-line p-4" />
      <div className="grid grid-cols-2 gap-3">
        <select value={voice} onChange={(e) => setVoice(e.target.value)} className="rounded-lg bg-panel border border-line p-3">{VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select>
        <select value={language} onChange={(e) => setLanguage(e.target.value)} className="rounded-lg bg-panel border border-line p-3">{LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select>
      </div>
      <label className="block text-sm text-slate-400">Vitesse : {speed.toFixed(2)}
        <input type="range" min={0.7} max={1.2} step={0.05} value={speed} onChange={(e) => setSpeed(+e.target.value)} className="w-full accent-violet" />
      </label>
      <button onClick={generate} disabled={busy || !text.trim()} className="w-full rounded-lg bg-gradient-to-r from-volt to-violet p-3 font-semibold disabled:opacity-40">
        {busy ? "Génération en cours…" : `Générer la voix (${cost} crédits)`}
      </button>
      {msg && <p role="alert" className="text-sm text-red-400">{msg}</p>}
      {url && (<div className="rounded-xl bg-panel border border-line p-4 space-y-2"><audio controls src={url} className="w-full" /><a href={url} download="voix.mp3" className="text-volt text-sm">Télécharger en MP3</a></div>)}
      <h2 className="pt-4 font-semibold">Historique</h2>
      {history.length === 0 && <p className="text-sm text-slate-500">Vos voix générées apparaîtront ici.</p>}
      <ul className="space-y-2 text-sm text-slate-400">{history.map((h) => <li key={h.id} className="rounded-lg border border-line p-3">{new Date(h.created_at).toLocaleString("fr-FR")} — {h.input?.chars} caractères — {h.status === "done" ? "terminé" : h.status === "failed" ? "échec (remboursé)" : "en cours"}</li>)}</ul>
    </main>
  );
}
