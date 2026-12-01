import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";
import { videoProvider } from "@/lib/providers";
import { STYLES } from "@/lib/video";

const err = (m: string, s: number) => NextResponse.json({ error: m }, { status: s });

export async function POST(req: NextRequest) {
  const db = adminClient();
  const { data: auth } = await db.auth.getUser(req.headers.get("authorization")?.replace("Bearer ", ""));
  const user = auth?.user; if (!user) return err("Connectez-vous pour continuer.", 401);
  const b = await req.json();

  const mode = ["text", "image", "ad"].includes(b.mode) ? b.mode : "text";
  const style = STYLES[b.style] ? b.style : "realiste";
  const duration = [5, 10].includes(Number(b.duration)) ? Number(b.duration) : 5;
  const ratio = b.ratio === "720:1280" ? "720:1280" : "1280:720";
  let prompt = String(b.prompt ?? "").trim();
  if (mode === "ad") prompt = `Advertisement video for ${String(b.product ?? "").trim()}. ${prompt}`;
  prompt = `${prompt}. ${STYLES[style]}`.slice(0, 1000);
  if (prompt.length < 15) return err("Décrivez la vidéo avec plus de détails.", 400);
  if ((mode === "image" || mode === "ad") && b.imagePath && !String(b.imagePath).startsWith(`${user.id}/`)) return err("Image invalide.", 400);
  if (mode === "image" && !b.imagePath) return err("Ajoutez une photo de départ.", 400);

  const since = new Date(Date.now() - 60_000).toISOString();
  const { count } = await db.from("generations").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("type", "video").gte("created_at", since);
  if ((count ?? 0) >= 3) return err("Trop de demandes. Réessayez dans une minute.", 429);
  const { data: profile } = await db.from("profiles").select("active").eq("id", user.id).single();
  if (!profile?.active) return err("Compte suspendu.", 403);

  const { data: price } = await db.from("settings").select("value").eq("key", "video_credits_per_sec").single();
  const credits = duration * Number(price?.value ?? 20);
  const { data: genId, error: rErr } = await db.rpc("reserve_credits", { p_user: user.id, p_amount: credits, p_type: "video", p_input: { mode, style, duration, ratio, prompt } });
  if (rErr) return err("Crédits insuffisants. Rechargez votre compte.", 402);

  try {
    let imageUrl: string | undefined;
    if (b.imagePath) {
      const { data: s } = await db.storage.from("inputs").createSignedUrl(b.imagePath, 3600);
      imageUrl = s?.signedUrl; if (!imageUrl) throw new Error("IMAGE_ERROR");
    }
    const { taskId, costUsd } = await videoProvider.start({ prompt, ratio, duration, imageUrl });
    await db.from("generations").update({ provider: videoProvider.name, provider_task_id: taskId, cost_usd: costUsd }).eq("id", genId);
    return NextResponse.json({ id: genId, credits });
  } catch (e: any) {
    await db.rpc("refund_credits", { p_generation: genId, p_error: String(e.message) });
    return err(e.message === "PROVIDER_NOT_CONFIGURED" ? "Le service vidéo n'est pas encore activé." : "Le lancement a échoué. Vos crédits ont été remboursés.", 502);
  }
}
