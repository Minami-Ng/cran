# Cran : mémo pour Claude

Carnet de musculation personnel. Un seul utilisateur, sur iPhone, à la salle, d'une main, parfois sans réseau.
**L'essentiel : noter une série sans effort et voir si on progresse sur chaque exercice.**

Ce fichier est public. Le cahier des charges complet et les décisions personnelles sont dans `donnees-privees/`
(à lire en début de session ; `decisions-privees.md` l'emporte sur `cahier-des-charges.md`).

## Règles de travail
1. Avancer étape par étape. À la fin de chacune : lancer les tests, dire comment vérifier soi-même, faire un commit,
   puis attendre l'accord.
2. Répondre en français simple. Expliquer chaque terme technique à sa première apparition.
3. Ne rien ajouter hors périmètre : noter l'idée dans `IDEES.md`.
4. En cas de doute entre deux solutions, prendre la plus simple à utiliser.

## Confidentialité (non négociable)
- `donnees-privees/` ne doit jamais entrer dans Git : notes, exports, programme, cahier des charges.
- Rien de personnel dans le code, les tests, les commits ou les fichiers publics : ni poids, ni charges, ni planning.
- Ne copier aucun contenu de guide ou de PDF dans le dépôt.
- Tests et démonstrations : données fictives uniquement (poids de corps fictif : 70 kg).
- Avant chaque commit : vérifier `git status` et `git check-ignore donnees-privees`.
- L'auteur des commits utilise l'adresse anonyme de GitHub (réglée dans ce dépôt seulement).

## Simplicité d'usage
- Une action principale par écran, en gros bouton, en bas, à portée du pouce.
- Refaire la même série = 1 appui. Changer une charge ou des reps = boutons - et +, ou clavier numérique.
- La dernière performance est visible sans appui.
- Zone tactile d'au moins 48 px ; chiffres importants très grands et contrastés (thème sombre).
- Annuler plutôt que demander confirmation. Confirmation réservée aux suppressions dans l'historique.
- Mots de tous les jours. Pas de jargon, pas de réglage obligatoire avant de commencer.
- Ni badges, ni séries de jours, ni message culpabilisant.

## Technique
- PWA (site installable sur l'écran d'accueil) : React, TypeScript, Vite.
- Dexie pour IndexedDB (la base de données du navigateur). Vitest pour les tests.
- Ni compte, ni serveur, ni traceur, ni API payante.
- Chaque série est écrite en base dès l'appui, avant toute animation.
- Les calculs sont des fonctions pures (sans lien avec l'affichage), testées.
- Une autre PWA existe sur la même adresse `github.io` : la base et les caches portent tous le préfixe `cran-`,
  et l'app ne touche jamais aux caches qui n'ont pas ce préfixe.
- Adresse prévue : `https://minami-ng.github.io/cran/` (nom de base Vite : `/cran/`).

## Décisions (29/12/2026)
- Nom : **Cran**. Signature : « Chaque séance, un cran de plus. »
- Rien n'est figé dans le code : exercices et séances se créent et se modifient dans l'app, ou s'importent
  par un fichier JSON privé. Le dépôt ne contient qu'une séance de démonstration fictive.
- Le type de charge se choisit dans une liste, par exercice ; la convention de saisie s'affiche à côté du champ.
- **Pas de RIR en V1** : ni saisie, ni calcul, ni suggestion de charge. Le mot peut figurer dans la cible, pour info.
- **Pas de suivi de la douleur.**
- 1RM estimé (Epley) = charge x (1 + reps / 30), pour 2 à 10 reps. Pour 1 rep : la charge. Au-delà de 10 : rien.
- Exercice « par côté » : un appui enregistre les deux côtés ; on peut les séparer s'ils diffèrent.
- Variantes d'une séance (phase 1, phase 2) = modèles distincts, choisis à la main.
- Import : « ajouter » complète sans rien effacer et sans doublon ; « restaurer » remplace tout.

## Exemples de calcul attendus (fictifs)
| Série | Résultat |
|---|---|
| 100 kg x 6 | 120 kg |
| 60 kg x 5 | 70 kg |
| 60 kg x 1 | 60 kg |
| 80 kg x 12 | pas d'estimation |
| traction +10 kg x 8, à 70 kg | 101,3 kg au total, soit +31,3 kg de lest |

## Étapes
- [x] 1. Plan, règles, confidentialité
- [ ] 2. Modèle de données, calculs et tests
- [ ] 3. Écran Séance avec une première séance, sauvegarde JSON, en local sur PC
- [ ] 4. GitHub, mise en ligne, installation sur iPhone
- [ ] 5. Création et modification de séances dans l'app, autres modèles, import de l'historique
- [ ] 6. Progression et records
- [ ] 7. Historique, réglages, export CSV, rappel de sauvegarde, finitions

## Commandes
À compléter à l'étape 2, à la création du projet.
