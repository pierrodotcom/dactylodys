# Suivi de projet

Mis à jour à la fin de chaque lot. Garder court (moins de 100 lignes) : ce qui est livré vit dans `docs/DECISIONS.md` et l'historique git. L'ancien suivi, jusqu'au 2 janvier 2027, est dans [archives/SUIVI-2026.md](archives/SUIVI-2026.md).

## État au 2027-01-02

En ligne : https://pierrodotcom.github.io/dactylodys/. 6 mondes, 39 leçons et un grand voyage de 12 escales ; 8 jeux, 30 scènes pour l'œuf, la recette et la fusée ; 925 mots, 293 phrases, 80 textes ; profil version 26.

| Jalon | État | Reste |
|---|---|---|
| J0 à J3 | Terminés | Essais sur Mac/Safari, Linux, Chromebook (Q7) |
| J4 Aventure | Code terminé | Test avec un enfant |
| J5 Version 1.0 (ADR-054) | Code terminé, deux audits complets corrigés | Essai NVDA, test avec un enfant, voix, CI sur 3 navigateurs |

## Audit complet du 2026-12-30

Ergonomie, visuel, qualité, diversité des exercices, état de la science. Tous les lots sont faits : rien de perdu (ADR-104), place aux dessins (105), parties plus justes (106), le mot qui se cache (107), premiers pas (109), fêter la fin (111), réponds à Floup et petit mot (112), grand voyage (113 et 114), cabane (115), dessins des scènes (116), pages des adultes et textes (117), solidité et rapidité (118).

## Prochaines actions

1. **Voix** : toute la voix du jeu avec Gradium, voix Ombeline (choix du porteur du 2026-12-31). Il écoute l'essai (`tools/voice/synthesize.js --try`) et choisit le réglage ; puis synthèse complète, `tools/voice/import.js`, une PR. Ne rien lancer tant que des textes changent encore.
2. **Réponses du porteur** au questionnaire : « Le doigt qui tape » d'office, quatre croquis de mise en scène (`/dev/croquis`), textes à relire.
3. **CI sur 3 navigateurs**, à proposer au porteur avant la version 1.0 (ADR-053).
4. Dictée, une fois la voix en place.
5. Mentions légales et « Édité par Euronaute », quand le porteur sera prêt.

## Attendu du porteur, et de lui seul

- Un nouveau test avec un enfant (grille ci-dessous), l'avis d'un ergothérapeute sur les doigtés réduits.
- Un iPhone ou un iPad (son après un appel), une vraie tablette (cabane au doigt), NVDA (`docs/essai-nvda.md`).
- Des testeurs Mac, Linux et Chromebook : leur envoyer la page `/dev/traces` du site.

## Restes connus

- `npm audit` : 17 alertes, aucune critique, aucune dans ce qui est publié ; les corriger demande des versions exclues (ADR-005).
- Peu de mots cachés au monde 6 ; les touches rares reviennent encore peu.
- Sur un téléphone à l'horizontale, les 12 escales demandent de défiler.
- Le dessin du clavier Mac attend une trace prise sur un vrai Mac.
- Une appli déjà installée peut garder son ancien nom.

## Ce que les deux tests avec un enfant ont appris (2026-10-13 et 2026-10-16)

- Il ne lit pas les consignes : elles doivent être dites et montrées. Il clique tout de suite sur ce qui est proposé.
- « C'est long » dès qu'un exercice dépasse 10 étapes ou 60 caractères ; il décroche après environ 4 exercices.
- Les animations lassent vite si elles se répètent, et se voient mal si elles sont trop courtes.
- Il regarde ses mains, puis le clavier à l'écran grâce à la main dessinée ; les index sont bien placés, les autres doigts moins.
- 2 étoiles pour 26 touches justes sur 28 l'ont frustré.

## Grille d'observation

Sans aider, pendant 10 minutes : comprend-il seul quoi faire à chaque écran ? regarde-t-il le clavier à l'écran ou ses mains ? que fait-il après une erreur (s'énerve, réessaie, ne remarque pas) ? rit-il ou sourit-il, et à quel moment ? quand décroche-t-il ? veut-il rejouer ? Noter tout mot incompris et toute touche Tab, Entrée ou Verr. Maj pressée par accident.

## Questions ouvertes

| # | Question | Bloque |
|---|---|---|
| Q7 | Trouver des testeurs sur Mac/Safari, Firefox Linux, Chromebook : le porteur n'a que Windows | Version 1.0 |

Le nom (Q6) est choisi : « Clavoyage », sans dépôt de marque ni de domaine pour l'instant.

## Réponses acquises

- Matériel du porteur : Windows, clavier NuPhy Node 100 en AZERTY, Chrome et Firefox (ni Edge, ni Mac).
- Il valide les **résultats**, pas le code : comptes rendus en comportement observable. Des enfants testeurs sont disponibles ; pas d'ergothérapeute pour l'instant.
- Doigté : 10 doigts et mode adapté (ADR-012, ADR-093).
- Dépôt public, GitHub Pages ; adresse anonyme GitHub pour tous les commits, blocage des pushs qui exposent l'adresse.
- Ports locaux : 5273 (dev) et 4273 (aperçu, tests) ; 5173 appartient à un autre projet du porteur.
