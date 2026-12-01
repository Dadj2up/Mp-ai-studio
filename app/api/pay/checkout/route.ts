import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";
import { paymentProvider } from "@/lib/providers";

const err = (m: string, s: number) => NextResponse.json({ error: m }, { status: s });

export async function POST(req: NextRequest) {
  const db = adminClient();
  const { data: auth } = await db.auth.getUser(req.headers.get("authorization")?.replace("Bearer ", ""));
  const user = auth?.user; if (!user) return err("Connectez-vous pour continuer.", 401);
  const { planId } = await req.json();
  // Le prix vient toujours de la base, jamais du navigateur.
  const { data: plan } = await db.from("plans").select("*").eq("id", planId).eq("active", true).single();
  if (!plan || plan.price_xof <= 0 || plan.credits <= 0) return err("Cette formule n'est pas disponible à l'achat.", 400);
  const { data: profile } = await db.from("profiles").select("active").eq("id", user.id).single();
  if (!profile?.active) return err("Compte suspendu.", 403);

  const { data: pay } = await db.from("payments").insert({ user_id: user.id, plan_id: plan.id, amount_xof: plan.price_xof, credits: plan.credits, provider: paymentProvider.name }).select("id").single();
  try {
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
    const { token, url } = await paymentProvider.create({
      amount: plan.price_xof, description: `MP AI STUDIO - formule ${plan.name} (${plan.credits} crédits)`, reference: pay!.id,
      returnUrl: `${site}/abonnement?paiement=retour`, cancelUrl: `${site}/abonnement?paiement=annule`, callbackUrl: `${site}/api/pay/ipn`,
    });
    await db.from("payments").update({ provider_token: token }).eq("id", pay!.id);
    return NextResponse.json({ url });
  } catch (e: any) {
    await db.from("payments").update({ status: "failed" }).eq("id", pay!.id);
    return err(e.message === "PROVIDER_NOT_CONFIGURED" ? "Le paiement n'est pas encore activé." : "Impossible de lancer le paiement. Réessayez.", 502);
  }
}
