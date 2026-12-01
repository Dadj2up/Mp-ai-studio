import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";

export async function GET(req: NextRequest) {
  const a = await requireAdmin(req); if ("error" in a) return a.error;
  const { db } = a;
  const { data: list } = await db.auth.admin.listUsers({ perPage: 200 });
  const [{ data: profiles }, { data: wallets }] = await Promise.all([db.from("profiles").select("id,role,active"), db.from("wallets").select("user_id,balance")]);
  const users = (list?.users ?? []).map((u) => ({
    id: u.id, email: u.email, created_at: u.created_at,
    role: profiles?.find((p) => p.id === u.id)?.role, active: profiles?.find((p) => p.id === u.id)?.active,
    balance: wallets?.find((w) => w.user_id === u.id)?.balance ?? 0,
  }));
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const a = await requireAdmin(req); if ("error" in a) return a.error;
  const { db, adminId } = a;
  const { id, action, amount } = await req.json();
  if (!id) return NextResponse.json({ error: "Utilisateur manquant." }, { status: 400 });
  if (id === adminId && action === "suspend") return NextResponse.json({ error: "Vous ne pouvez pas suspendre votre propre compte." }, { status: 400 });
  if (action === "suspend" || action === "reactivate") {
    await db.from("profiles").update({ active: action === "reactivate" }).eq("id", id);
  } else if (action === "add_credits") {
    const n = Math.trunc(Number(amount));
    if (!n || Math.abs(n) > 100000) return NextResponse.json({ error: "Montant invalide." }, { status: 400 });
    await db.rpc("admin_add_credits", { p_user: id, p_amount: n, p_admin: adminId });
  } else return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
