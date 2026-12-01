import { NextRequest, NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { adminClient } from "@/lib/supabase";
import { paymentProvider } from "@/lib/providers";

// Notification de paiement (IPN). On ne se fie jamais au contenu reçu : on vérifie l'origine, puis on redemande le statut au fournisseur.
export async function POST(req: NextRequest) {
  let hash = "", token = "";
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("json")) { const j = await req.json(); hash = j?.data?.hash ?? ""; token = j?.data?.invoice?.token ?? ""; }
  else { const f = await req.formData(); hash = String(f.get("data[hash]") ?? ""); token = String(f.get("data[invoice][token]") ?? ""); }

  const master = process.env.PAYDUNYA_MASTER_KEY; if (!master || !hash || !token) return new NextResponse("ignored", { status: 400 });
  const expected = Buffer.from(createHash("sha512").update(master).digest("hex")), got = Buffer.from(hash);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return new NextResponse("forbidden", { status: 403 });

  const db = adminClient();
  const { data: pay } = await db.from("payments").select("*").eq("provider_token", token).single();
  if (!pay) return new NextResponse("unknown", { status: 404 });
  if (pay.status === "paid") return new NextResponse("ok");

  const v = await paymentProvider.verify(token);
  if (!v.paid) return new NextResponse("pending");
  if (v.amount !== pay.amount_xof) { await db.from("payments").update({ status: "failed" }).eq("id", pay.id); return new NextResponse("amount mismatch", { status: 400 }); }
  await db.rpc("complete_payment", { p_payment: pay.id });
  return new NextResponse("ok");
}
