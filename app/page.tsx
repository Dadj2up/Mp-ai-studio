import Link from "next/link";
export default function Home() {
  return (
    <main className="mx-auto max-w-xl px-5 py-16">
      <h1 className="text-4xl font-bold">MP AI STUDIO</h1>
      <p className="mt-3 text-slate-400">Transformez un texte en voix professionnelle en quelques secondes.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/voix" className="rounded-lg bg-gradient-to-r from-volt to-violet px-5 py-3 font-semibold">Créer une voix</Link>
        <Link href="/montage" className="rounded-lg border border-line px-5 py-3">Montage vidéo</Link>
        <Link href="/video" className="rounded-lg border border-line px-5 py-3">Vidéo IA</Link>
        <Link href="/abonnement" className="rounded-lg border border-line px-5 py-3">Abonnement</Link>
        <Link href="/creations" className="rounded-lg border border-line px-5 py-3">Mes créations</Link>
        <Link href="/connexion" className="rounded-lg border border-line px-5 py-3">Se connecter</Link>
      </div>
    </main>
  );
}
