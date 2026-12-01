import type { VoiceProvider } from "./types";
export const elevenlabs: VoiceProvider = {
  name: "elevenlabs",
  async generate(r) {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) throw new Error("PROVIDER_NOT_CONFIGURED");
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${r.voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        text: r.text,
        model_id: "eleven_multilingual_v2",
        language_code: r.language,
        voice_settings: { stability: r.stability, similarity_boost: 0.75, style: r.style, speed: r.speed },
      }),
    });
    if (!res.ok) throw new Error(`PROVIDER_ERROR_${res.status}`);
    // Coût indicatif en USD : à ajuster selon votre forfait ElevenLabs.
    return { audio: Buffer.from(await res.arrayBuffer()), mime: "audio/mpeg", costUsd: r.text.length * 0.00018 };
  },
};
