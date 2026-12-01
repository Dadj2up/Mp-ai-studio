import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";
import { voiceProvider } from "@/lib/providers";
import { VOICES } from "@/lib/voices";

const MAX_CHARS = 2500;
const err = (m: string, s: number) => NextResponse.json({ error: m }, { status: s });

export async function POST(req: NextRequest) {
  const db = adminClient();
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  const { data: auth } = await db.auth.getUser(token);
  const user = auth?.user;
  if (!user) return err("Connectez-vous pour continuer.", 401);

  const b = await req.json();
  const text = String(b.text ?? "").trim();
  const voice = VOICES.find((v) => v.id === b.voice);
  const language = ["fr", "en"].includes(b.language) ? b.language : "fr";
  const speed = Math.min(1.2, Math.max(0.7, Number(b.speed) || 1));
  if (!text || text.length > MAX_CHARS) return err(`Le texte doit faire entre 1 et ${MAX_CHARS} caractères.`, 400);
  if (!voice || !voice.voiceId) return err("Cette voix n'est pas encore configurée par l'administrateur.", 400);

  // Limitation anti-abus : 10 générations par minute et par utilisateur
  const since = new Date(Date.now() - 60_000).toISOString();
  const { count } = await db.from("generations").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
  if ((count ?? 0) >= 10) return err("Trop de demandes. Réessayez dans une minute.", 429);

  const { data: profile } = await db.from("profiles").select("active").eq("id", user.id).single();
  if (!profile?.active) return err("Compte suspendu.", 403);

  // 1) Réserver les crédits (échoue si solde insuffisant)
  const { data: price } = await db.from("settings").select("value").eq("key", "voice_credits_per_100_chars").single();
  const credits = Math.ceil(text.length / 100) * Number(price?.value ?? 1);
  const { data: genId, error: rErr } = await db.rpc("reserve_credits", { p_user: user.id, p_amount: credits, p_type: "voice", p_input: { chars: text.length, voice: voice.id, language } });
  if (rErr) return err("Crédits insuffisants. Rechargez votre compte.", 402);

  try {
    // 2) Générer avec le fournisseur
    const out = await voiceProvider.generate({ text, voiceId: voice.voiceId, language, speed, stability: voice.stability, style: voice.style });
    const path = `${user.id}/${genId}.mp3`;
    const { error: upErr } = await db.storage.from("creations").upload(path, out.audio, { contentType: out.mime });
    if (upErr) throw new Error("STORAGE_ERROR");
    await db.from("generations").update({ status: "done", output_path: path, provider: voiceProvider.name, cost_usd: out.costUsd }).eq("id", genId);
    const { data: signed } = await db.storage.from("creations").createSignedUrl(path, 3600);
    return NextResponse.json({ id: genId, url: signed?.signedUrl, credits });
  } catch (e: any) {
    // 3) Échec : rembourser et journaliser
    await db.rpc("refund_credits", { p_generation: genId, p_error: String(e.message) });
    const msg = e.message === "PROVIDER_NOT_CONFIGURED" ? "Le service de voix n'est pas encore activé." : "La génération a échoué. Vos crédits ont été remboursés.";
    return err(msg, 502);
  }
}
