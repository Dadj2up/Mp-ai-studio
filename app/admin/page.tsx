"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase";

const sb = browserClient();
async function api(path: string, body?: any) {
  const { data } = await sb.auth.getSession();
  const res = await fetch(path, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}` }, body: body ? JSON.stringify(body) : undefined });
  const j = await res.json(); if (!res.ok) throw new Error(j.error); return j;
}

export default function Admin() {
  const [tab, setTab] = useState<"stats" | "users" | "pay" | "prices">("stats");
  const [err, setErr] = useState(""); const [stats, setStats] = useState<any>(null);
  const [pays, setPays] = useState<any[]>([]); const [users, setUsers] = useState<any[]>([]); const [cfg, setCfg] = useState<any>(null);
  const run = (f: () => Promise<any>) => f().then(() => setErr("")).catch((e) => setErr(e.message));
  const loadUsers = () => run(async () => setUsers((await api("/api/admin/users")).users));
  const loadCfg = () => run(async () => setCfg(await api("/api/admin/settings")));
  useEffect(() => { run(async () => setStats(await api("/api/admin/stats"))); loadUsers(); loadCfg(); run(async () => setPays((await api("/api/admin/payments")).payments)); }, []);

  const box = "rounded-xl bg-panel border border-line p-4";
  const input = "rounded-lg bg-ink border border-line p-2 w-24";
  const days = stats ? Object.entries(stats.perDay as Record<string, number>).sort().slice(-7) : [];
  const max = Math.max(1, ...days.map(([, n]) => n));

  return (
    <main className="mx-auto max-w-2xl px-5 py-8 space-y-4">
      <h1 className="text-2xl font-bold">Administration</h1>
      <nav className="flex gap-2">{([["stats", "Statistiques"], ["users", "Utilisateurs"], ["pay", "Paiements"], ["prices", "Tarifs"]] as const).map(([k, l]) =>
        <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-4 py-2 ${tab === k ? "bg-gradient-to-r from-volt to-violet" : "border border-line"}`}>{l}</button>)}</nav>
      {err && <p role="alert" className="text-sm text-red-400">{err}</p>}

      {tab === "stats" && stats && (<>
        <div className="grid grid-cols-2 gap-3">
          {[["Utilisateurs", stats.users], ["Actifs (7 jours)", stats.activeUsers7d], ["Voix générées", stats.voices], ["Vidéos IA générées", stats.videos], ["Revenus (30 jours)", `${(stats.revenue30d ?? 0).toLocaleString("fr-FR")} FCFA`], ["Crédits utilisés (30 jours)", stats.credits30d], ["Dépense API (30 jours)", `${stats.apiCostUsd30d} $`]].map(([l, v]) =>
            <div key={l as string} className={box}><div className="text-2xl font-bold">{v}</div><div className="text-sm text-slate-400">{l}</div></div>)}
        </div>
        <div className={box}><h2 className="mb-3 font-semibold">Générations par jour</h2>
          {days.length === 0 && <p className="text-sm text-slate-500">Aucune génération sur la période.</p>}
          {days.map(([d, n]) => <div key={d} className="flex items-center gap-2 text-sm"><span className="w-20 text-slate-400">{d.slice(5)}</span><div className="h-3 rounded bg-gradient-to-r from-volt to-violet" style={{ width: `${(n / max) * 70}%` }} /><span>{n}</span></div>)}
        </div></>)}

      {tab === "users" && (<ul className="space-y-2">{users.map((u) => (
        <li key={u.id} className={`${box} space-y-2`}>
          <div className="flex justify-between"><span className="break-all">{u.email}</span><span className={u.active ? "text-slate-400" : "text-red-400"}>{u.active ? `${u.balance} crédits` : "suspendu"}</span></div>
          <div className="flex gap-2 text-sm">
            <button className="rounded-lg border border-line px-3 py-1" onClick={() => { const n = prompt("Crédits à ajouter (négatif pour retirer)"); if (n) run(async () => { await api("/api/admin/users", { id: u.id, action: "add_credits", amount: n }); await loadUsers(); }); }}>Ajouter des crédits</button>
            <button className="rounded-lg border border-line px-3 py-1" onClick={() => run(async () => { await api("/api/admin/users", { id: u.id, action: u.active ? "suspend" : "reactivate" }); await loadUsers(); })}>{u.active ? "Suspendre" : "Réactiver"}</button>
          </div>
        </li>))}</ul>)}

      {tab === "pay" && (<ul className="space-y-2 text-sm">{pays.length === 0 && <p className="text-slate-500">Aucun paiement pour le moment.</p>}{pays.map((p) => (
        <li key={p.id} className={`${box} flex justify-between gap-2`}><span className="break-all">{p.email}<span className="block text-slate-400">{new Date(p.created_at).toLocaleDateString("fr-FR")}, {p.plan_id}, {p.credits} crédits</span></span>
          <span className="text-right">{p.amount_xof.toLocaleString("fr-FR")} FCFA<span className={`block ${p.status === "paid" ? "text-volt" : "text-slate-400"}`}>{p.status === "paid" ? "payé" : p.status === "pending" ? "en attente" : "échoué"}</span></span></li>))}</ul>)}

      {tab === "prices" && cfg && (<>
        <div className={box}><h2 className="mb-2 font-semibold">Coût d'une voix</h2>
          <label className="text-sm text-slate-400">Crédits pour 100 caractères
            <input className={`${input} ml-2`} defaultValue={cfg.settings?.find((s: any) => s.key === "voice_credits_per_100_chars")?.value}
              onBlur={(e) => run(() => api("/api/admin/settings", { setting: { key: "voice_credits_per_100_chars", value: e.target.value } }))} /></label></div>
        <div className={box}><h2 className="mb-2 font-semibold">Coût d'une vidéo</h2>
          <label className="text-sm text-slate-400">Crédits par seconde de vidéo
            <input className={`${input} ml-2`} defaultValue={cfg.settings?.find((s: any) => s.key === "video_credits_per_sec")?.value}
              onBlur={(e) => run(() => api("/api/admin/settings", { setting: { key: "video_credits_per_sec", value: e.target.value } }))} /></label></div>
        {cfg.plans.map((p: any) => (<div key={p.id} className={`${box} space-y-2`}><div className="font-semibold">{p.name}</div>
          <label className="text-sm text-slate-400 mr-4">Prix (FCFA) <input className={input} type="number" defaultValue={p.price_xof}
            onBlur={(e) => run(async () => { await api("/api/admin/settings", { plan: { ...p, price_xof: e.target.value } }); await loadCfg(); })} /></label>
          <label className="text-sm text-slate-400">Crédits <input className={input} type="number" defaultValue={p.credits}
            onBlur={(e) => run(async () => { await api("/api/admin/settings", { plan: { ...p, credits: e.target.value } }); await loadCfg(); })} /></label></div>))}
        <p className="text-sm text-slate-500">Les modifications s'enregistrent en quittant le champ.</p></>)}
    </main>
  );
}
