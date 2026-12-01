# MP AI STUDIO — Étape 1 : Voix IA

## Installation
1. `npm install`
2. Créer un projet Supabase, exécuter `supabase/schema.sql`, créer un bucket privé `creations`.
3. Copier `.env.example` en `.env.local` et remplir les valeurs (ELEVENLABS_API_KEY peut rester vide au début).
4. Dans `lib/voices.ts`, renseigner les `voiceId` de votre bibliothèque ElevenLabs.
5. `npm run dev` puis ouvrir http://localhost:3000

## Administration (étape 2)
1. Exécuter `supabase/admin.sql`.
2. Se nommer administrateur avec la requête SQL en bas de ce fichier.
3. Ouvrir `/admin` : statistiques, utilisateurs (suspendre, ajouter des crédits), tarifs.
Le rôle est vérifié côté serveur à chaque appel `/api/admin/*`.

## Montage vidéo (étape 3)
Page `/montage` : le montage et l'export se font dans le navigateur (ffmpeg.wasm), sans coût serveur ni crédits.
Importer, découper, fusionner, réordonner, titre, musique, formats 9:16 / 16:9 / 1:1 / 4:5, export MP4 720p ou 1080p.
Police du titre : `public/font.ttf`.

## Vidéo IA (étape 4)
1. Exécuter `supabase/video.sql` et créer un bucket privé `inputs`.
2. Renseigner `RUNWAY_API_KEY` (clé créée sur dev.runwayml.com) quand vous l'avez.
3. Page `/video` : texte vers vidéo, image vers vidéo, publicité vidéo. Le prix (crédits par seconde) se règle dans /admin > Tarifs.
Le suivi se fait par interrogation depuis la page : si l'utilisateur ferme la page, la vidéo est récupérée à son retour (à brancher dans la bibliothèque, étape suivante).

## Paiements (étape 5)
1. Exécuter `supabase/payments.sql`.
2. Créer un compte PayDunya Business, puis une application (mode test) pour obtenir les clés. Les mettre dans `.env.local`. `NEXT_PUBLIC_SITE_URL` doit être l'adresse HTTPS publique du site.
3. Fixer les prix des formules dans /admin > Tarifs. Page client : `/abonnement`. Suivi des paiements : /admin > Paiements.
4. Tester en mode test avant de passer `PAYDUNYA_MODE=live`.
Chaque paiement crédite un pack et active la formule 30 jours. Le renouvellement est manuel (pas de prélèvement automatique).

## Bibliothèque (étape 6)
Exécuter `supabase/library.sql`. Page `/creations` : voix et vidéos au même endroit, lecture, téléchargement, renommage, suppression, reprise automatique des vidéos en cours. Une création bloquée plus de 10 minutes est remboursée.
Les montages vidéo se font dans le navigateur et ne sont pas encore sauvegardés (voir ci-dessous).

## Sécurité
- Les clés (ElevenLabs, service role) ne sont lues que dans `app/api/*` et `lib/providers`.
- Les crédits sont réservés avant génération et remboursés automatiquement en cas d'échec.
- Limite de 10 générations par minute par utilisateur.

## Changer de fournisseur
Ajouter un fichier dans `lib/providers/` qui respecte `VoiceProvider`, puis le brancher dans `lib/providers/index.ts`.

## Pas encore inclus (étapes suivantes)
Avatars IA, sauvegarde des projets de montage, sous-titres automatiques, WAV, réinitialisation du mot de passe, WAV, voix personnalisée, aperçu avant génération.
