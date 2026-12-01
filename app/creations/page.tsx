"use client";
import { useCallback, useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase";

type Item = { id: string; type: string; status: string; title: string | null; input: any; credits: number; created_at: string; url: string | null };
const FILTERS: [string, string][] = [["all", "Tout"], ["voice", "Voix"], ["video", "Vidéos"]];

export default function Creations() {
  const sb = browserClient();
  const [items, setItems] = useState<Item[] | null>(null); const [filter, setFilter] = useState("all"); const [msg, setMsg] = useState("");
  const call = useCallback(async (method = "GET", body?: any, qs = "") => {
    const { data } = await sb.auth.getSession();
    const res = await fetch(`/api/creations${qs}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}` }, body: body ? JSON.stringify(body) : undefined });
    const j = await res.json(); if (!res.ok) throw new Error(j.error); return j;
  }, []);
  const load = useCallback(() => call().then((j) => setItems(j.items)).catch((e) => setMsg(e.message)), [call]);

  useEffect(() => { sb.auth.getUser().then(({ data }) => { if (!data.user) location.href = "/connexion"; else load(); }); }, []);

  // Reprise : chaque vidéo en cours est interrogée toutes les 6 secondes, même si la page a été fermée entre-temps.
  useEffect(() => {
    const running = (items ?? []).filter((i) => i.type === "video" && i.status === "pending");
    if (running.length === 0) return;
    const t = setInterval(async () => {
      const { data } = await sb.auth.getSession(); let changed = false;
      for (const v of running) {
        const r = await fetch(`/api/video/status?id=${v.id}`, { headers: { Authorization: `Bearer ${data.session?.access_token}` } });
        if ((await r.json()).status !== "running") changed = true;
      }
      if (changed) load();
    }, 6000);
    return () => clearInterval(t);
  }, [items]);

  const name = (i: Item) => i.title || `${i.type === "voice" ? "Voix" : "Vidéo"} du ${new Date(i.created_at).toLocaleDateString("fr-FR")}`;
  const shown = (items ?? []).filter((i) => filter === "all" || i.type === filter);
  const box = "rounded-xl bg-panel border border-line p-4 space-y-2";

  return (
    <main className="mx-auto max-w-xl px-5 py-8 space-y-4">
      <h1 className="text-2xl font-bold">Mes créations</h1>
      <nav className="flex gap-2">{FILTERS.map(([k, l]) => <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-4 py-2 ${filter === k ? "bg-gradient-to-r from-volt to-violet" : "border border-line"}`}>{l}</button>)}</nav>
      {msg && <p role="alert" className="text-sm text-red-400">{msg}</p>}
      {items === null && <p className="text-sm text-slate-500">Chargement…</p>}
      {items && shown.length === 0 && <p className="text-sm text-slate-500">Rien ici pour le moment. Créez une voix ou une vidéo, elle apparaîtra dans cette liste.</p>}
      {shown.map((i) => (
        <article key={i.id} className={box}>
          <div className="flex justify-between gap-2"><h2 className="font-semibold break-words">{name(i)}</h2>
            <span className="text-sm text-slate-400 shrink-0">{i.status === "done" ? "terminé" : i.status === "failed" ? "échoué, remboursé" : "en cours"}</span></div>
          <p className="text-sm text-slate-400">{i.type === "voice" ? `${i.input.chars ?? 0} caractères` : `${i.input.duration ?? "?"} secondes`}, {i.credits} crédits</p>
          {i.status === "done" && i.url && (i.type === "voice" ? <audio controls src={i.url} className="w-full" /> : <video controls src={i.url} className="w-full rounded-lg bg-black max-h-72" />)}
          <div className="flex gap-4 text-sm">
            {i.url && <a className="text-volt" href={i.url} download={i.type === "voice" ? "voix.mp3" : "video.mp4"}>Télécharger</a>}
            <button onClick={() => { const t = prompt("Nouveau nom", name(i)); if (t) call("PATCH", { id: i.id, title: t }).then(load).catch((e) => setMsg(e.message)); }}>Renommer</button>
            {i.status !== "pending" && <button className="text-red-400" onClick={() => { if (confirm("Supprimer définitivement cette création ?")) call("DELETE", undefined, `?id=${i.id}`).then(load).catch((e) => setMsg(e.message)); }}>Supprimer</button>}
          </div>
        </article>))}
    </main>
  );
}
