"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase";

const LABELS: Record<string, string> = { paid: "payé", pending: "en attente", failed: "échoué" };
export default function Abonnement() {
  const sb = browserClient();
  const [plans, setPlans] = useState<any[]>([]); const [pays, setPays] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null); const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(""); const [msg, setMsg] = useState("");

  async function load() {
    const { data: u } = await sb.auth.getUser(); if (!u.user) return (location.href = "/connexion");
    setPlans(((await sb.from("plans").select("*").order("price_xof")).data ?? []).filter((p) => p.price_xof > 0 && p.credits > 0));
    setPays((await sb.from("payments").select("*").order("created_at", { ascending: false }).limit(10)).data ?? []);
    setProfile((await sb.from("profiles").select("plan_id,plan_until").single()).data);
    setBalance((await sb.from("wallets").select("balance").single()).data?.balance ?? 0);
  }
  useEffect(() => {
    load(); const q = new URLSearchParams(location.search).get("paiement");
    if (q === "annule") setMsg("Paiement annulé. Aucun montant n'a été débité.");
    if (q === "retour") { setMsg("Paiement en cours de vérification. Vos crédits arrivent dès la confirmation."); const t = setInterval(load, 5000); setTimeout(() => clearInterval(t), 60000); return () => clearInterval(t); }
  }, []);

  async function pay(planId: string) {
    setBusy(planId); setMsg("");
    const { data: s } = await sb.auth.getSession();
    const res = await fetch("/api/pay/checkout", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token}` }, body: JSON.stringify({ planId }) });
    const j = await res.json(); setBusy("");
    if (!res.ok) return setMsg(j.error); location.href = j.url;
  }

  const box = "rounded-xl bg-panel border border-line p-4";
  return (
    <main className="mx-auto max-w-xl px-5 py-8 space-y-4">
      <header className="flex items-baseline justify-between"><h1 className="text-2xl font-bold">Mon abonnement</h1><span className="text-sm text-slate-400">{balance ?? "…"} crédits</span></header>
      {profile?.plan_until && new Date(profile.plan_until) > new Date() && <p className="text-sm text-slate-400">Formule active jusqu'au {new Date(profile.plan_until).toLocaleDateString("fr-FR")}.</p>}
      {msg && <p role="status" className="text-sm text-volt">{msg}</p>}
      {plans.length === 0 && <p className="text-sm text-slate-500">Aucune formule payante n'est disponible pour le moment.</p>}
      {plans.map((p) => (
        <div key={p.id} className={`${box} flex items-center justify-between gap-3`}>
          <div><div className="font-semibold">{p.name}</div><div className="text-sm text-slate-400">{p.credits} crédits, {p.price_xof.toLocaleString("fr-FR")} FCFA</div></div>
          <button onClick={() => pay(p.id)} disabled={!!busy} className="rounded-lg bg-gradient-to-r from-volt to-violet px-4 py-2 font-semibold disabled:opacity-40">{busy === p.id ? "Ouverture…" : "Payer"}</button>
        </div>))}
      {plans.length > 0 && <p className="text-sm text-slate-500">Paiement par Wave, Orange Money ou carte sur la page sécurisée de PayDunya.</p>}
      <h2 className="pt-4 font-semibold">Mes paiements</h2>
      {pays.length === 0 && <p className="text-sm text-slate-500">Vos paiements apparaîtront ici.</p>}
      <ul className="space-y-2 text-sm text-slate-400">{pays.map((p) => <li key={p.id} className="rounded-lg border border-line p-3">{new Date(p.created_at).toLocaleDateString("fr-FR")}, {p.amount_xof.toLocaleString("fr-FR")} FCFA, {LABELS[p.status] ?? p.status}</li>)}</ul>
    </main>
  );
}
