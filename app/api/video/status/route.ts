import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";
import { videoProvider } from "@/lib/providers";

export async function GET(req: NextRequest) {
  const db = adminClient();
  const { data: auth } = await db.auth.getUser(req.headers.get("authorization")?.replace("Bearer ", ""));
  const user = auth?.user; if (!user) return NextResponse.json({ error: "Connectez-vous." }, { status: 401 });
  const { data: g } = await db.from("generations").select("*").eq("id", req.nextUrl.searchParams.get("id")).eq("user_id", user.id).single();
  if (!g) return NextResponse.json({ error: "Création introuvable." }, { status: 404 });

  const sign = async (p: string) => (await db.storage.from("creations").createSignedUrl(p, 3600)).data?.signedUrl;
  if (g.status === "done") return NextResponse.json({ status: "done", url: await sign(g.output_path) });
  if (g.status === "failed") return NextResponse.json({ status: "failed", error: "La génération a échoué. Vos crédits ont été remboursés." });
  if (!g.provider_task_id) return NextResponse.json({ status: "running" });

  try {
    const p = await videoProvider.poll(g.provider_task_id);
    if (p.status === "running") return NextResponse.json({ status: "running" });
    if (p.status === "failed" || !p.url) {
      await db.rpc("refund_credits", { p_generation: g.id, p_error: p.error ?? "NO_OUTPUT" });
      return NextResponse.json({ status: "failed", error: "La génération a échoué. Vos crédits ont été remboursés." });
    }
    // Les liens du fournisseur sont temporaires : on copie la vidéo dans notre stockage.
    const file = await fetch(p.url); if (!file.ok) throw new Error("DOWNLOAD_ERROR");
    const path = `${user.id}/${g.id}.mp4`;
    const { error } = await db.storage.from("creations").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: "video/mp4" });
    if (error) throw new Error("STORAGE_ERROR");
    await db.from("generations").update({ status: "done", output_path: path }).eq("id", g.id);
    return NextResponse.json({ status: "done", url: await sign(path) });
  } catch {
    return NextResponse.json({ status: "running" }); // erreur passagère : le client réessaiera
  }
}
