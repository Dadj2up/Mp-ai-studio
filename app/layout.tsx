import "./globals.css";
import { Space_Grotesk } from "next/font/google";
const font = Space_Grotesk({ subsets: ["latin"], variable: "--font" });
export const metadata = { title: "MP AI STUDIO", description: "Voix, vidéo et avatars créés avec l'IA" };
export default function Root({ children }: { children: React.ReactNode }) {
  return (<html lang="fr" className={font.variable}><body>{children}</body></html>);
}
