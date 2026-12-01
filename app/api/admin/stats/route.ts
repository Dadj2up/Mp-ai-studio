import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";

export async function GET(req: NextRequest) {
  const a = await requireAdmin(req); if ("error" in a) return a.error;
  const { db } = a;
  const count = async (q: any) => (await q).count ?? 0;
  const week = new Date(Date.now() - 7 * 86400_000).toISOString();
  const [users, voices, videos, active] = await Promise.all([
    count(db.from("profiles").select("id", { count: "exact", head: true })),
    count(db.from("generations").select("id", { count: "exact", head: true }).eq("type", "voice").eq("status", "done")),
    count(db.from("generations").select("id", { count: "exact", head: true }).eq("type", "video").eq("status", "done")),
    db.from("generations").select("user_id").gte("created_at", week),
  ]);
  const { data: rows } = await db.from("generations").select("credits,cost_usd,status,created_at").eq("status", "done").gte("created_at", new Date(Date.now() - 30 * 86400_000).toISOString());
  const all = rows ?? [];
  const perDay: Record<string, number> = {};
  all.forEach((r) => { const d = r.created_at.slice(0, 10); perDay[d] = (perDay[d] ?? 0) + 1; });
  const { data: paid } = await db.from("payments").select("amount_xof").eq("status", "paid").gte("paid_at", new Date(Date.now() - 30 * 86400_000).toISOString());
  return NextResponse.json({
    revenue30d: (paid ?? []).reduce((s, r) => s + r.amount_xof, 0),
    users, voices, videos,
    activeUsers7d: new Set((active.data ?? []).map((r: any) => r.user_id)).size,
    credits30d: all.reduce((s, r) => s + r.credits, 0),
    apiCostUsd30d: Number(all.reduce((s, r) => s + Number(r.cost_usd ?? 0), 0).toFixed(2)),
    perDay,
  });
}
