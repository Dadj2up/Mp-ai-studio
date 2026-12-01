import type { VideoProvider } from "./types";
const API = "https://api.dev.runwayml.com/v1";
const headers = () => {
  const key = process.env.RUNWAY_API_KEY;
  if (!key) throw new Error("PROVIDER_NOT_CONFIGURED");
  return { Authorization: `Bearer ${key}`, "X-Runway-Version": "2024-11-06", "Content-Type": "application/json" };
};
export const runway: VideoProvider = {
  name: "runway",
  async start(r) {
    const model = process.env.RUNWAY_VIDEO_MODEL || "gen4.5";
    const res = await fetch(`${API}/${r.imageUrl ? "image_to_video" : "text_to_video"}`, {
      method: "POST", headers: headers(),
      body: JSON.stringify({ model, promptText: r.prompt, ratio: r.ratio, duration: r.duration, ...(r.imageUrl ? { promptImage: r.imageUrl } : {}) }),
    });
    if (!res.ok) throw new Error(`PROVIDER_ERROR_${res.status}`);
    const j = await res.json();
    // Coût indicatif : 12 crédits Runway par seconde pour gen4.5, environ 0,01 $ le crédit. À ajuster selon votre modèle.
    return { taskId: j.id, costUsd: r.duration * 12 * 0.01 };
  },
  async poll(id) {
    const res = await fetch(`${API}/tasks/${id}`, { headers: headers() });
    if (!res.ok) throw new Error(`PROVIDER_ERROR_${res.status}`);
    const t = await res.json();
    if (t.status === "SUCCEEDED") return { status: "done", url: t.output?.[0] };
    if (t.status === "FAILED" || t.status === "CANCELLED") return { status: "failed", error: String(t.failure ?? "FAILED") };
    return { status: "running" };
  },
};
