"use client";
import { useRef, useState } from "react";

type Clip = { id: number; name: string; file: File; url: string; dur: number; start: number; end: number };
const RATIOS: Record<string, [number, number]> = { "9:16": [9, 16], "16:9": [16, 9], "1:1": [1, 1], "4:5": [4, 5] };
const even = (n: number) => Math.round(n / 2) * 2;
const CORE = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm";

export default function Montage() {
  const ff = useRef<any>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [music, setMusic] = useState<File | null>(null); const [vol, setVol] = useState(0.4);
  const [title, setTitle] = useState(""); const [tFrom, setTFrom] = useState(0); const [tTo, setTTo] = useState(3);
  const [ratio, setRatio] = useState("9:16"); const [quality, setQuality] = useState(720);
  const [busy, setBusy] = useState(false); const [pct, setPct] = useState(0); const [step, setStep] = useState("");
  const [out, setOut] = useState(""); const [err, setErr] = useState("");

  function addFiles(files: FileList | null) {
    Array.from(files ?? []).forEach((file) => {
      const url = URL.createObjectURL(file); const v = document.createElement("video");
      v.preload = "metadata"; v.src = url;
      v.onloadedmetadata = () => setClips((c) => [...c, { id: Date.now() + Math.random(), name: file.name, file, url, dur: v.duration, start: 0, end: +v.duration.toFixed(1) }]);
      v.onerror = () => setErr(`Le fichier ${file.name} n'est pas une vidéo lisible.`);
    });
  }
  const upd = (id: number, patch: Partial<Clip>) => setClips((c) => c.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) => setClips((c) => { const n = [...c]; const j = i + d; if (j < 0 || j >= n.length) return n; [n[i], n[j]] = [n[j], n[i]]; return n; });

  async function load() {
    if (ff.current) return ff.current;
    const { FFmpeg } = await import("@ffmpeg/ffmpeg"); const { toBlobURL } = await import("@ffmpeg/util");
    const f = new FFmpeg();
    f.on("progress", ({ progress }: any) => setPct(Math.min(99, Math.round(progress * 100))));
    await f.load({ coreURL: await toBlobURL(`${CORE}/ffmpeg-core.js`, "text/javascript"), wasmURL: await toBlobURL(`${CORE}/ffmpeg-core.wasm`, "application/wasm") });
    ff.current = f; return f;
  }
  async function hasAudio(f: any, name: string) {
    let log = ""; const h = ({ message }: any) => (log += message + "\n");
    f.on("log", h); await f.exec(["-i", name]); f.off("log", h); return /Stream #\d+:\d+.*Audio:/.test(log);
  }

  async function exportVideo() {
    setErr(""); setOut(""); setBusy(true); setPct(0);
    try {
      const { fetchFile } = await import("@ffmpeg/util"); setStep("Chargement du moteur de montage…");
      const f = await load();
      const [rw, rh] = RATIOS[ratio];
      const W = rw < rh ? quality : even(quality * rw / rh), H = rw < rh ? even(quality * rh / rw) : quality;
      let list = "";
      for (let i = 0; i < clips.length; i++) {
        const c = clips[i]; setStep(`Préparation du clip ${i + 1}/${clips.length}…`);
        const inName = `in${i}`; await f.writeFile(inName, await fetchFile(c.file));
        const audio = await hasAudio(f, inName); const d = (c.end - c.start).toFixed(2);
        await f.exec(["-ss", String(c.start), "-i", inName, ...(audio ? [] : ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"]),
          "-vf", `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=30,setsar=1`,
          "-map", "0:v", "-map", audio ? "0:a" : "1:a", "-t", d, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26", "-pix_fmt", "yuv420p",
          "-c:a", "aac", "-ar", "44100", "-ac", "2", `c${i}.mp4`]);
        await f.deleteFile(inName); list += `file 'c${i}.mp4'\n`;
      }
      setStep("Assemblage final…"); setPct(0);
      await f.writeFile("list.txt", list);
      const args = ["-f", "concat", "-safe", "0", "-i", "list.txt"]; const filters: string[] = [];
      if (music) { await f.writeFile("music", await fetchFile(music)); args.push("-stream_loop", "-1", "-i", "music"); }
      let vf = "null";
      if (title.trim()) {
        await f.writeFile("font.ttf", await fetchFile("/font.ttf")); await f.writeFile("t.txt", title.trim());
        vf = `drawtext=fontfile=font.ttf:textfile=t.txt:fontcolor=white:fontsize=${Math.round(H / 20)}:x=(w-text_w)/2:y=h*0.78:box=1:boxcolor=black@0.55:boxborderw=14:enable='between(t,${tFrom},${tTo})'`;
      }
      filters.push(`[0:v]${vf}[v]`);
      if (music) filters.push(`[1:a]volume=${vol}[m]`, `[0:a][m]amix=inputs=2:duration=first:dropout_transition=0[a]`);
      args.push("-filter_complex", filters.join(";"), "-map", "[v]", "-map", music ? "[a]" : "0:a", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", "-movflags", "+faststart", "out.mp4");
      const code = await f.exec(args); if (code !== 0) throw new Error("Le montage a échoué. Essayez avec des vidéos plus courtes.");
      const data = await f.readFile("out.mp4"); setOut(URL.createObjectURL(new Blob([data], { type: "video/mp4" }))); setPct(100);
    } catch (e: any) { setErr(e.message || "Erreur pendant l'export."); } finally { setBusy(false); setStep(""); }
  }

  const f = "rounded-lg bg-ink border border-line p-2"; const box = "rounded-xl bg-panel border border-line p-4";
  const total = clips.reduce((s, c) => s + (c.end - c.start), 0);
  return (
    <main className="mx-auto max-w-xl px-5 py-8 space-y-4">
      <h1 className="text-2xl font-bold">Montage vidéo</h1>
      <label className={`${box} block text-center cursor-pointer text-volt`}>Ajouter des vidéos
        <input type="file" accept="video/*" multiple hidden onChange={(e) => addFiles(e.target.files)} /></label>
      {sel !== null && clips.find((c) => c.id === sel) && <video src={clips.find((c) => c.id === sel)!.url} controls className="w-full rounded-xl bg-black max-h-80" />}
      {clips.length === 0 && <p className="text-sm text-slate-500">Importez une ou plusieurs vidéos pour commencer le montage.</p>}
      <ul className="space-y-2">{clips.map((c, i) => (
        <li key={c.id} className={`${box} space-y-2`}>
          <div className="flex justify-between gap-2"><button className="text-left truncate" onClick={() => setSel(c.id)}>{i + 1}. {c.name}</button>
            <span className="flex gap-2 text-slate-400"><button aria-label="Monter" onClick={() => move(i, -1)}>↑</button><button aria-label="Descendre" onClick={() => move(i, 1)}>↓</button><button aria-label="Supprimer" onClick={() => setClips((x) => x.filter((y) => y.id !== c.id))}>✕</button></span></div>
          <div className="flex items-center gap-2 text-sm text-slate-400">Début <input className={`${f} w-20`} type="number" min={0} max={c.end - 0.5} step={0.1} value={c.start} onChange={(e) => upd(c.id, { start: Math.max(0, +e.target.value) })} />
            Fin <input className={`${f} w-20`} type="number" min={c.start + 0.5} max={c.dur} step={0.1} value={c.end} onChange={(e) => upd(c.id, { end: Math.min(c.dur, +e.target.value) })} /> s sur {c.dur.toFixed(1)}</div>
        </li>))}</ul>
      <div className={`${box} space-y-3`}>
        <h2 className="font-semibold">Titre</h2>
        <input className={`${f} w-full`} placeholder="Texte affiché sur la vidéo" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="text-sm text-slate-400">De <input className={`${f} w-16`} type="number" min={0} value={tFrom} onChange={(e) => setTFrom(+e.target.value)} /> à <input className={`${f} w-16`} type="number" min={0} value={tTo} onChange={(e) => setTTo(+e.target.value)} /> secondes</div>
      </div>
      <div className={`${box} space-y-3`}>
        <h2 className="font-semibold">Musique</h2>
        <input type="file" accept="audio/*" onChange={(e) => setMusic(e.target.files?.[0] ?? null)} className="text-sm" />
        {music && <label className="block text-sm text-slate-400">Volume : {Math.round(vol * 100)} %<input type="range" min={0} max={1} step={0.05} value={vol} onChange={(e) => setVol(+e.target.value)} className="w-full accent-violet" /></label>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <select className={f} value={ratio} onChange={(e) => setRatio(e.target.value)}><option value="9:16">9:16 TikTok, Reels, Shorts</option><option value="16:9">16:9 YouTube</option><option value="1:1">1:1 Réseaux sociaux</option><option value="4:5">4:5 Publication verticale</option></select>
        <select className={f} value={quality} onChange={(e) => setQuality(+e.target.value)}><option value={720}>720p</option><option value={1080}>1080p</option></select>
      </div>
      <button disabled={busy || clips.length === 0} onClick={exportVideo} className="w-full rounded-lg bg-gradient-to-r from-volt to-violet p-3 font-semibold disabled:opacity-40">
        {busy ? `${step} ${pct}%` : `Exporter en MP4 (${total.toFixed(0)} s)`}</button>
      {err && <p role="alert" className="text-sm text-red-400">{err}</p>}
      {out && <div className={`${box} space-y-2`}><video src={out} controls className="w-full rounded-lg" /><a href={out} download="montage.mp4" className="text-volt text-sm">Télécharger le MP4</a></div>}
    </main>
  );
}
