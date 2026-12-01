import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";

export async function GET(req: NextRequest) {
  const a = await requireAdmin(req); if ("error" in a) return a.error;
  const [{ data: settings }, { data: plans }] = await Promise.all([a.db.from("settings").select("*"), a.db.from("plans").select("*").order("price_xof")]);
  return NextResponse.json({ settings, plans });
}

export async function POST(req: NextRequest) {
  const a = await requireAdmin(req); if ("error" in a) return a.error;
  const b = await req.json();
  if (b.plan) {
    const price = Math.trunc(Number(b.plan.price_xof)), credits = Math.trunc(Number(b.plan.credits));
    if (price < 0 || credits < 0 || isNaN(price) || isNaN(credits)) return NextResponse.json({ error: "Valeurs invalides." }, { status: 400 });
    await a.db.from("plans").update({ price_xof: price, credits, name: String(b.plan.name).slice(0, 40) }).eq("id", b.plan.id);
  }
  if (b.setting) {
    const v = Number(b.setting.value);
    if (!["voice_credits_per_100_chars", "video_credits_per_sec"].includes(b.setting.key) || !(v >= 1 && v <= 1000)) return NextResponse.json({ error: "Valeur invalide." }, { status: 400 });
    await a.db.from("settings").update({ value: String(Math.trunc(v)) }).eq("key", b.setting.key);
  }
  return NextResponse.json({ ok: true });
}
