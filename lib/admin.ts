import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "./supabase";
// Vérifie côté serveur que l'appelant est administrateur. Retourne { db, adminId } ou une réponse d'erreur.
export async function requireAdmin(req: NextRequest) {
  const db = adminClient();
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  const { data } = await db.auth.getUser(token);
  if (!data?.user) return { error: NextResponse.json({ error: "Connectez-vous." }, { status: 401 }) };
  const { data: p } = await db.from("profiles").select("role,active").eq("id", data.user.id).single();
  if (p?.role !== "admin" || !p.active) return { error: NextResponse.json({ error: "Accès réservé aux administrateurs." }, { status: 403 }) };
  return { db, adminId: data.user.id };
}
