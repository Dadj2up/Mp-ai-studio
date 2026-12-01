import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";

export async function GET(req: NextRequest) {
  const a = await requireAdmin(req); if ("error" in a) return a.error;
  const { data } = await a.db.from("payments").select("id,user_id,plan_id,amount_xof,credits,status,provider,created_at,paid_at").order("created_at", { ascending: false }).limit(100);
  const { data: list } = await a.db.auth.admin.listUsers({ perPage: 200 });
  return NextResponse.json({ payments: (data ?? []).map((p) => ({ ...p, email: list?.users.find((u) => u.id === p.user_id)?.email })) });
}
