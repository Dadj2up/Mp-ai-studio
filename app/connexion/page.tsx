"use client";
import { useState } from "react";
import { browserClient } from "@/lib/supabase";

export default function Connexion() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [msg, setMsg] = useState(""); const sb = browserClient();
  async function submit(mode: "in" | "up") {
    const { error } = mode === "in" ? await sb.auth.signInWithPassword({ email, password }) : await sb.auth.signUp({ email, password });
    if (error) return setMsg(error.message);
    if (mode === "in") location.href = "/voix"; else setMsg("Compte créé. Vérifiez votre e-mail puis connectez-vous.");
  }
  return (
    <main className="mx-auto max-w-sm px-5 py-16 space-y-3">
      <h1 className="text-2xl font-bold">Connexion</h1>
      <input className="w-full rounded-lg bg-panel border border-line p-3" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="w-full rounded-lg bg-panel border border-line p-3" type="password" placeholder="Mot de passe" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button onClick={() => submit("in")} className="w-full rounded-lg bg-gradient-to-r from-volt to-violet p-3 font-semibold">Se connecter</button>
      <button onClick={() => submit("up")} className="w-full rounded-lg border border-line p-3">Créer un compte</button>
      {msg && <p className="text-sm text-slate-400">{msg}</p>}
    </main>
  );
}
