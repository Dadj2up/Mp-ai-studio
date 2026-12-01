import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";

async function who(req: NextRequest) {
  const db = adminClient();
  const { data } = await db.auth.getUser(req.headers.get("authorization")?.replace("Bearer ", ""));
  return { db, user: data?.user };
}
const no = () => NextResponse.json({ error: "Connectez-vous." }, { status: 401 });

export async function GET(req: NextRequest) {
  const { db, user } = await who(req); if (!user) return no();
  const { data } = await db.from("generations").select("id,type,status,title,input,output_path,provider_task_id,credits,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  const rows = data ?? [];
  // Ménage : une création restée "en cours" sans tâche fournisseur depuis plus de 10 minutes est abandonnée, on rembourse.
  const stale = Date.now() - 10 * 60_000;
  for (const g of rows) {
    if (g.status === "pending" && !g.provider_task_id && new Date(g.created_at).getTime() < stale) {
      await db.rpc("refund_credits", { p_generation: g.id, p_error: "STALE" }); g.status = "failed";
    }
  }
  const paths = rows.filter((g) => g.status === "done" && g.output_path).map((g) => g.output_path);
  const { data: signed } = paths.length ? await db.storage.from("creations").createSignedUrls(paths, 3600) : { data: [] };
  const urls = new Map((signed ?? []).map((s: any) => [s.path, s.signedUrl]));
  return NextResponse.json({ items: rows.map((g) => ({ id: g.id, type: g.type, status: g.status, title: g.title, input: { chars: g.input?.chars, prompt: g.input?.prompt, duration: g.input?.duration }, credits: g.credits, created_at: g.created_at, url: urls.get(g.output_path) ?? null })) });
}

export async function PATCH(req: NextRequest) {
  const { db, user } = await who(req); if (!user) return no();
  const { id, title } = await req.json();
  const t = String(title ?? "").trim().slice(0, 80);
  if (!t) return NextResponse.json({ error: "Le nom ne peut pas être vide." }, { status: 400 });
  await db.from("generations").update({ title: t }).eq("id", id).eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const { db, user } = await who(req); if (!user) return no();
  const id = req.nextUrl.searchParams.get("id");
  const { data: g } = await db.from("generations").select("status,output_path").eq("id", id).eq("user_id", user.id).single();
  if (!g) return NextResponse.json({ error: "Création introuvable." }, { status: 404 });
  if (g.status === "pending") return NextResponse.json({ error: "Attendez la fin de la génération avant de supprimer." }, { status: 409 });
  if (g.output_path) await db.storage.from("creations").remove([g.output_path]);
  await db.from("generations").delete().eq("id", id).eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}
