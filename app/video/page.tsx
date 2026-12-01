"use client";
import { useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase";
import { STYLE_LABELS } from "@/lib/video";

type Mode = "text" | "image" | "ad";
const MODES: [Mode, string][] = [["text", "Texte vers vidéo"], ["image", "Image vers vidéo"], ["ad", "Publicité"]];

export default function Video() {
  const sb = browserClient();
  const [mode, setMode] = useState<Mode>("text");
  const [prompt, setPrompt] = useState(""); const [product, setProduct] = useState("");
  const [style, setStyle] = useState("realiste"); const [duration, setDuration] = useState(5); const [ratio, setRatio] = useState("1280:720");
  const [image, setImage] = useState<File | null>(null);
  const [busy, setBusy] = useState(false); const [status, setStatus] = useState(""); const [msg, setMsg] = useState("");
  const [url, setUrl] = useState(""); const timer = useRef<any>(null);

  useEffect(() => { sb.auth.getUser().then(({ data }) => { if (!data.user) location.href = "/connexion"; }); return () => clearInterval(timer.current); }, []);
  const token = async () => (await sb.auth.getSession()).data.session?.access_token;

  function watch(id: string) {
    setStatus("Génération en cours, cela peut prendre quelques minutes…");
    timer.current = setInterval(async () => {
      const r = await fetch(`/api/video/status?id=${id}`, { headers: { Authorization: `Bearer ${await token()}` } });
      const j = await r.json();
      if (j.status === "running") return;
      clearInterval(timer.current); setBusy(false); setStatus("");
      if (j.status === "done") setUrl(j.url); else setMsg(j.error ?? "Erreur.");
    }, 5000);
  }

  async function generate() {
    setBusy(true); setMsg(""); setUrl("");
    let imagePath: string | undefined;
    if (image) {
      const uid = (await sb.auth.getUser()).data.user!.id;
      imagePath = `${uid}/${Date.now()}-${image.name.replace(/[^\w.]/g, "_")}`;
      const { error } = await sb.storage.from("inputs").upload(imagePath, image);
      if (error) { setBusy(false); return setMsg("L'envoi de la photo a échoué."); }
    }
    const res = await fetch("/api/video/start", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` }, body: JSON.stringify({ mode, prompt, product, style, duration, ratio, imagePath }) });
    const j = await res.json();
    if (!res.ok) { setBusy(false); return setMsg(j.error); }
    watch(j.id);
  }

  const f = "rounded-lg bg-panel border border-line p-3";
  return (
    <main className="mx-auto max-w-xl px-5 py-8 space-y-4">
      <h1 className="text-2xl font-bold">Générer une vidéo</h1>
      <nav className="flex gap-2 flex-wrap">{MODES.map(([k, l]) => <button key={k} onClick={() => setMode(k)} className={`rounded-lg px-4 py-2 ${mode === k ? "bg-gradient-to-r from-volt to-violet" : "border border-line"}`}>{l}</button>)}</nav>
      {mode === "ad" && <input className={`${f} w-full`} placeholder="Nom du produit ou de l'entreprise" value={product} onChange={(e) => setProduct(e.target.value)} />}
      {mode !== "text" && (<label className={`${f} block text-sm text-slate-400`}>{mode === "ad" ? "Photo du produit (facultatif)" : "Photo de départ"}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block" onChange={(e) => setImage(e.target.files?.[0] ?? null)} /></label>)}
      <textarea className={`${f} w-full`} rows={4} maxLength={900} value={prompt} onChange={(e) => setPrompt(e.target.value)}
        placeholder={mode === "image" ? "Décrivez le mouvement souhaité" : mode === "ad" ? "Message publicitaire à faire passer" : "Décrivez la vidéo : lieu, action, ambiance"} />
      <div className="grid grid-cols-3 gap-3">
        <select className={f} value={style} onChange={(e) => setStyle(e.target.value)}>{Object.entries(STYLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select className={f} value={duration} onChange={(e) => setDuration(+e.target.value)}><option value={5}>5 secondes</option><option value={10}>10 secondes</option></select>
        <select className={f} value={ratio} onChange={(e) => setRatio(e.target.value)}><option value="1280:720">16:9</option><option value="720:1280">9:16</option></select>
      </div>
      <button onClick={generate} disabled={busy || prompt.trim().length < 5} className="w-full rounded-lg bg-gradient-to-r from-volt to-violet p-3 font-semibold disabled:opacity-40">{busy ? "En cours…" : "Générer la vidéo"}</button>
      {status && <p className="text-sm text-slate-400">{status}</p>}
      {msg && <p role="alert" className="text-sm text-red-400">{msg}</p>}
      {url && <div className="rounded-xl bg-panel border border-line p-4 space-y-2"><video src={url} controls className="w-full rounded-lg" /><a href={url} download="video-ia.mp4" className="text-volt text-sm">Télécharger le MP4</a></div>}
    </main>
  );
}
