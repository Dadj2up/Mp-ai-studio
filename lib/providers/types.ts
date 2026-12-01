export type VoiceRequest = { text: string; voiceId: string; language: string; speed: number; stability: number; style: number };
export type VoiceResult = { audio: Buffer; mime: string; costUsd: number };
// Tout fournisseur de voix doit respecter cette interface : en changer = ajouter un fichier ici.
export interface VoiceProvider { name: string; generate(req: VoiceRequest): Promise<VoiceResult>; }

export type VideoRequest = { prompt: string; ratio: "1280:720" | "720:1280"; duration: number; imageUrl?: string };
export type VideoPoll = { status: "running" | "done" | "failed"; url?: string; error?: string };
// Génération vidéo asynchrone : start() lance la tâche, poll() consulte son avancement.
export interface VideoProvider { name: string; start(req: VideoRequest): Promise<{ taskId: string; costUsd: number }>; poll(taskId: string): Promise<VideoPoll>; }

export type CheckoutRequest = { amount: number; description: string; reference: string; returnUrl: string; cancelUrl: string; callbackUrl: string };
// Paiement par redirection : create() renvoie l'adresse de la page de paiement, verify() confirme auprès du fournisseur.
export interface PaymentProvider { name: string; create(req: CheckoutRequest): Promise<{ token: string; url: string }>; verify(token: string): Promise<{ paid: boolean; amount: number }>; }
