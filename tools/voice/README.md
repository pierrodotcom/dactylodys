# Voix des consignes : de l'enregistrement aux fichiers publiés

Deux façons de faire la voix du jeu :

- **la voix de synthèse** (ADR-108, choix du porteur) : § 0 ;
- **une personne qui enregistre** sur la page `/dev/voix` : § 1 et 2. Rien n'est alors envoyé sur Internet.

Dans les deux cas, on obtient une archive, et `import.js` en fait les fichiers que le site publie. Le jeu, lui, ne contacte jamais le service de voix : il ne lit que des fichiers publiés avec lui.

Un texte = un fichier, nommé par l'empreinte du texte (`voiceKey`). Un texte réécrit n'a donc plus d'enregistrement : l'outil le signale.

## 0. Faire dire les textes par la voix de synthèse

Il faut une offre du service qui permet l'usage public, et une clé. L'outil demande la clé au lancement, sans l'afficher ni l'enregistrer (ou la lit dans la variable d'environnement `GRADIUM_API_KEY`).

```
node "C:\Projets\DactyloDys\tools\voice\synthesize.js" --plan
node "C:\Projets\DactyloDys\tools\voice\synthesize.js" --try
node "C:\Projets\DactyloDys\tools\voice\synthesize.js" --all --variant posee
```

- `--plan` compte les textes et les caractères, sans clé.
- `--try` fait dire quelques phrases dans chaque variante de `synthesis.json`, et crée une page `ecoute.html` pour comparer.
- `--all` fait dire tous les textes qui manquent (un arrêt se reprend), crée la page d'écoute et l'archive. La page donne la liste des phrases cochées, à remettre après `--redo`.
- Un mot mal dit se corrige dans `pronunciations` (texte affiché → texte envoyé), sans toucher au jeu, puis `--redo`.

Publier : `import.js` avec l'option `--synthesis`, qui remplace **toute** la voix publiée. Deux voix ne se mélangent jamais.

## 1. Enregistrer

Ouvrir la page `/dev/voix` du site (en HTTPS, ou sur `localhost` pendant le développement), de préférence sur un téléphone. Lire chaque texte, puis télécharger l'archive `voix-fr__<date>.zip`. Les prises restent dans le navigateur tant qu'on ne les efface pas : on peut s'y reprendre en plusieurs fois.

La page lit le manifeste publié (`static/voice/fr/manifest.json`), comme le jeu : par défaut, elle ne montre que les textes **sans voix en ligne**, et ses boutons, sa position (« Texte 3 sur … ») et son compte ne portent que sur eux. Chaque texte dit son état : « À enregistrer », « Déjà en ligne » ou « Enregistré » (une prise est dans ce navigateur). La case « Montrer aussi les textes déjà en ligne » rend la liste entière, pour refaire un texte : la nouvelle prise remplacera l'ancienne à l'import. Si le manifeste ne se charge pas (page ouverte sans réseau avant toute visite, ou fichier absent), la page le dit et montre tous les textes. L'archive contient toutes les prises du navigateur, celles des textes déjà en ligne comprises.

## 2. Importer

Déposer l'archive dans le projet (par exemple dans `docs\voix\`), puis, depuis l'invite de commandes Windows :

```
node "C:\Projets\DactyloDys\tools\voice\import.js" "C:\Projets\DactyloDys\docs\voix\voix-fr__2026-10-14.zip"
```

L'outil :

- vérifie l'archive (`enregistrements.json`, un fichier WAV mono 16 bits par texte, empreinte de chaque texte) ;
- écrit `static\voice\fr\<clé>.mp3` si `ffmpeg` est dans le PATH (MP3 mono, débit `mp3BitrateKbps` de `content\common\voice.json`), sinon `static\voice\fr\<clé>.wav`, et il le dit ;
- écrit `static\voice\fr\manifest.json`, que l'appli lit pour savoir quels textes ont une voix ;
- ajoute ou met à jour la ligne de la voix dans `static\ATTRIBUTIONS.md` (nom à créditer ou « contribution anonyme », licence CC BY-SA 4.0) ;
- affiche un rapport : textes sans enregistrement, enregistrements dont le texte n'existe plus, poids total.

Importer une deuxième archive complète la première : un texte enregistré de nouveau remplace l'ancien fichier, les autres sont gardés, et chaque personne reste créditée.

Pour supprimer les enregistrements dont le texte n'existe plus :

```
node "C:\Projets\DactyloDys\tools\voice\import.js" "C:\Projets\DactyloDys\docs\voix\voix-fr__2026-10-14.zip" --prune
```

Pour garder les fichiers WAV même si `ffmpeg` est installé, ajouter `--no-ffmpeg`. Pour écrire ailleurs que dans le dépôt (essai), ajouter `--target "C:\un\autre\dossier"`.

## 3. Vérifier et publier

```
cd /d "C:\Projets\DactyloDys" && npm run verify
```

Puis valider `static\voice\` et `static\ATTRIBUTIONS.md` dans le même commit.

## À savoir

- L'outil n'utilise que Node 24, sans aucune dépendance. Il charge directement les modules TypeScript de l'appli (`src/lib/audio/`) : l'empreinte d'un texte et la liste des textes à dire n'existent qu'à un seul endroit.
- Les parcours et récits dont il faut dire les textes sont listés dans `tools/voice/config.json`. Ajouter un récit = ajouter son chemin dans `story`.
- La page `/dev/voix` propose d'abord les ouvertures et les fins de monde du récit (ADR-042), puis les consignes (phrases courtes, une par touche, ou consigne entière d'une leçon qui n'en a pas, consignes propres au Mac) et le rappel, puis les lignes des leçons du récit, puis les messages dits pendant le jeu (questions de Floup, bilan, demande d'aide, pause, vérification du clavier, Verr. Maj : `src/lib/audio/voice-messages.ts`), et enfin, facultatives, les consignes entières des leçons dites en phrases courtes : elles ne sont dites que tant qu'une de ces phrases n'est pas enregistrée.
- Les consignes entières des leçons dites en phrases courtes restent dans la liste, facultatives : `--prune` ne supprime donc pas leur enregistrement, qui sert tant que les phrases courtes de la leçon ne sont pas toutes enregistrées.
- Sans `ffmpeg`, compter environ 45 Ko par seconde de voix (WAV) ; avec, environ 8 Ko par seconde (MP3 à 64 kbit/s).
- La logique (plan d'import, manifeste, rapport, tableau des attributions) est dans `tools/voice/lib/` et testée par `src/lib/audio/voice-import.test.ts` ; l'outil entier est lancé par `src/routes/dev/voix/import-tool.test.ts`.
