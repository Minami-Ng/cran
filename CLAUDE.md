# Hoplete : mémo pour Claude

Carnet d'entraînement personnel pour un athlète. Un seul utilisateur, sur iPhone, à la salle, d'une main, parfois sans réseau.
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
- Un gros bouton dit ce qu'il fait : « Valider la série 3 », « Commencer la séance », « Enregistrer la séance ».
- Mots de tous les jours. Pas de jargon, pas de réglage obligatoire avant de commencer.
- Ni badges, ni séries de jours, ni message culpabilisant. Dash taquine, dans les limites décrites plus bas.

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
- Nom : **Hoplete** (31/12/2026), signature : « Train for your next leap. » Écrits dans `src/marque.ts`. L'app s'appelait
  Cran : l'adresse, la base, les caches et `app: 'cran'` dans les fichiers gardent ce nom, sinon l'app installée perdrait
  ses données.
- Rien n'est figé dans le code : exercices et séances se créent et se modifient dans l'app, ou s'importent
  par un fichier JSON privé. Le dépôt ne contient qu'une séance de démonstration fictive et une bibliothèque d'exercices
  courants (noms d'usage seulement).
- Le type de charge se choisit dans une liste, par exercice ; la convention de saisie s'affiche sous le nombre, avec
  l'unité (« kg par haltère »).
- **Pas de RIR en V1** : ni saisie, ni calcul, ni suggestion de charge. Le mot peut figurer dans la cible, pour info.
- **Pas de suivi de la douleur.**
- 1RM estimé (Epley) = charge x (1 + reps / 30), pour 2 à 10 reps. Pour 1 rep : la charge. Au-delà de 10 : rien.
- Exercice « par côté » : un appui enregistre les deux côtés ; on peut les séparer s'ils diffèrent.
- Variantes d'une séance (phase 1, phase 2) = modèles distincts, choisis à la main.
- Import : « ajouter » complète sans rien effacer et sans doublon ; « restaurer » remplace tout.
  Seule exception : un fichier de programme (sans séances) met à jour les modèles jamais modifiés dans l'app.

## Précisions sur les calculs (étape 2)
- Record « 5 reps » = meilleure charge pour **au moins** 5 reps. À égalité, la première date est gardée.
- Évolution sur 3 mois = dernière séance comparée à la première séance des 3 derniers mois.
  Moins de deux séances sur la période : pas d'évolution affichée.
- Exercice assisté : pas de 1RM estimé ; la meilleure charge est la plus petite aide.
- Exercice en secondes : pas de 1RM estimé ; on suit la durée.
- Une série notée d'un seul côté compte pour moitié dans le total de reps.
- Une séance garde sa propre copie de la liste d'exercices : la modifier ne change pas le modèle, sauf si je le demande
  sur la page de fin.
- Le type de charge et la mesure d'un exercice ne changent plus dès qu'une série est notée (sinon l'historique se
  mélange). Contrôlé dans `src/base/programme.ts`.

## Précisions sur l'écran Séance (étape 3)
- Série proposée = même rang que la dernière fois. Si la charge a été changée aujourd'hui alors qu'elle était
  constante la dernière fois, la nouvelle charge est gardée pour les séries suivantes.
- Le gros bouton ignore un second appui à moins de 600 ms : c'est un rebond du doigt.
- Corriger une série : chaque appui sur - ou + est enregistré tout de suite, et « Annuler » rend la valeur d'avant.
- Un exercice n'apparaît qu'une fois par séance. Les exercices enchaînés se déplacent ensemble.
- Record annoncé seulement s'il bat un palier déjà établi, ou plus de reps à la même charge ; jamais à la toute
  première séance d'un exercice.
- La reprise après fermeture se calcule à partir de la dernière série : rien d'autre n'est à mémoriser.
- Dans une app vide, un import rend tout tel quel, séance en cours comprise.
- Les données sont rangées par adresse : celles de `localhost` ne suivent pas sur le site publié.

## Mise en ligne (étape 4)
- Envoyer `main` sur GitHub publie le site : `.github/workflows/mise-en-ligne.yml` contrôle les types, lance les
  tests, puis publie. Si une vérification échoue, l'ancienne version reste en ligne.
- L'écran se redessine un instant après l'écriture en base. Un test attend donc toujours les deux (`waitFor`, `findBy…`) :
  sinon il passe sur le PC et échoue sur GitHub.
- Une nouvelle version s'installe en silence et s'affiche au lancement suivant, jamais pendant une séance.
- Le site publié ne peut communiquer avec aucun autre site (politique de sécurité dans `vite.config.ts`).
  Toute bibliothèque qui charge quelque chose ailleurs sera donc bloquée : c'est voulu.
- Sur iPhone, Safari et l'app installée ont chacun leurs données. Toujours ouvrir l'app depuis son icône.
  Supprimer l'icône efface les données : exporter avant.

## Création dans l'app (étape 5)
- Réglages > « Mes séances » et « Exercices ». On peut aussi créer un exercice depuis la recherche, en pleine séance.
- Bibliothèque de base : une centaine d'exercices courants (`src/modele/bibliotheque.ts`). Ils complètent mes exercices dans
  toutes les listes de choix, sans doublon (nom, autres noms, identifiant), et n'entrent dans la base que si on les
  choisit. Le catalogue personnel reste dans le fichier de programme privé.
- Muscles (`src/modele/groupes.ts`) : un principal (`groupe`) et d'autres (`autresGroupes`, facultatif). Ils sont rangés en six
  familles, qui servent de titres et de filtres : pectoraux, dos, épaules, bras, abdos, jambes. Le dos se choisit en haut ou bas
  du dos. Les anciens mots larges (« jambes », « bras », « tronc », « dos ») restent acceptés, mais ne sont plus proposés.
- La recherche accepte les mots dans n'importe quel ordre, muscles compris.
- Pompes, squats ou fentes au poids du corps : type « sans charge », on suit les reps. Le type « poids du corps » est
  réservé aux exercices où l'on soulève tout son corps (tractions, dips), sinon le 1RM estimé serait faux.
- Un modèle s'enregistre à chaque changement. Retirer un exercice s'annule ; supprimer un modèle se confirme, et ne
  touche jamais aux séances déjà notées.
- Un exercice utilisé quelque part ne se supprime pas. Deux exercices ne peuvent pas porter le même nom.
- « Sans match : +1 série » se choisit à la main sur la page de départ, à chaque fois, et ne concerne que les exercices réglés
  pour cela : sans eux, le choix n'apparaît pas. « Refaire la dernière » repart toujours du nombre de séries normal.

## Progression et records (étape 6)
- Onglet « Progression », en trois vues : « Résumé », « Exercices » et « Records » (voir plus bas, 02/01/2027). Toucher un
  exercice, dans n'importe laquelle, ouvre sa fiche : dernière séance, meilleur, évolution, une courbe à la fois, records.
- Seules les séances terminées comptent : une séance à moitié faite ressemblerait à une baisse.
- Une série de plus de 10 reps n'est pas estimée. Si elle prouve un meilleur niveau que les autres (elle vaut au moins
  10 reps à la même charge), la séance n'a pas de point de 1RM : sinon, passer de 8 à 12 reps montrerait une baisse.
- Filtres des exercices : « En progrès », « Objectifs » et familles de muscles. Seuls ceux qui donnent un résultat sont
  proposés.
- Courbe affichée d'abord : 1RM estimé. Au poids du corps sans lest : les reps. Assisté : l'aide (plus bas = mieux).
  Aucun point possible : la courbe suivante de la liste.
- Courbe dessinée à la main en SVG (`src/composants/Courbe.tsx`), sans bibliothèque. Pointillés = plus de 28 jours sans
  l'exercice. L'axe couvre au moins 10 % de la valeur, pour ne pas grossir un petit écart.
- Anciens records sans date (`references`) : affichés pour mémoire, hors courbes et hors records.
- Une baisse s'affiche sans couleur d'alerte ni commentaire.

## Historique et sauvegarde (étape 7)
- Onglet « Historique » : séances terminées par mois, la plus récente d'abord. On filtre par famille de muscles, et par nom
  de séance ou par exercice. Avec un exercice, chaque ligne montre ce qui a été fait ce jour-là.
- Une ligne : le jour en grand, le nom de la séance et ses exercices. Le mois reste affiché en haut pendant le défilement.
- Fiche d'une séance : la date en haut (jamais dans le futur), puis les exercices. Toucher une série la corrige. Le nom, la
  note et les heures sont repliés en bas. Un changement s'annule. Supprimer la séance se confirme, et c'est définitif.
- « Annuler » remet la séance exactement comme elle était (`retablirSeance`) : jamais d'exercice caché dans sa liste.
- « Changer », à côté du nom de l'exercice, comme pendant une séance : le remplacer, ou le retirer. Les règles sont dans
  `src/seance/passee.ts`. Les séries sont gardées ; si la charge ne se compte pas pareil (barre, puis haltères), elle est
  demandée avant, une fois pour toutes les séries. Jamais deux fois le même exercice. Le programme ne change pas.
- « + Série » et « Ajouter un exercice » enchaînent « Valider la série 2 », puis 3, jusqu'au nombre prévu. Un exercice prévu ce
  jour-là mais pas noté est proposé en premier.
- « Séance oubliée » : une séance faite sans l'app. On choisit le jour (hier au départ), puis la séance, et on la remplit en un
  appui par série. Une séance sans aucune série n'est pas gardée quand on la ferme.
- Une séance commencée un autre jour se signale en haut de l'écran Séance, avec un bouton pour la terminer.
- Poids du corps (Réglages) : une pesée par jour, entre 20 et 300 kg.
- Rappel de sauvegarde, sur l'accueil seulement : 14 jours depuis la dernière sauvegarde (ou depuis la première séance
  notée dans l'app) **et** au moins une nouvelle séance. Une pause ne déclenche rien. Aucune notification.
- La date de la dernière sauvegarde est dans `localStorage` (`cran-derniere-sauvegarde`) : elle concerne l'appareil et
  ne part pas dans le fichier. Restaurer un fichier compte comme une sauvegarde ; exporter un CSV, non.
- CSV : point-virgule, virgule décimale, UTF-8 avec marque de début, une ligne par série, échauffements compris.
  Une gauche et une droite portent le même numéro de série.
- Un effet React ne doit rien renvoyer d'autre qu'une fonction : `scrollIntoView` renvoie une promesse dans les
  navigateurs récents, et une flèche sans accolades fait alors planter l'écran.

## Écrans allégés (31/12/2026)
- Chaque écran répond à « qu'est-ce que je fais maintenant ? ». Le reste est retiré, ou rangé à un appui.
- Page de départ (`Depart.tsx`), à chaque séance : heure d'arrivée, puis l'échauffement s'il y en a un (`rappel` du modèle, une
  étape par ligne). Validée en un appui, elle est mémorisée dans la séance (`echauffementFait`) et ne revient pas.
- On ne note plus de série d'échauffement. Le champ `echauffement` reste pour les anciennes données : exclu des calculs,
  présent dans le CSV, et une ancienne série peut redevenir normale depuis sa correction.
- Entre les compteurs et « Valider », aucun bouton. « Changer » est en haut, à côté du nom. « Noter chaque côté » et « Superset avec le suivant » sont dans la liste
  des exercices.
- Écran d'exercice : le nom, la cible sur une ligne, la dernière fois s'il y en a une, les séries (faites, puis à venir),
  les compteurs et le bouton. Ne rien écrire quand il n'y a rien à dire (jamais « première fois avec cet exercice »).
- Consigne, tempo et explication du RIR sont dans le volet « Consignes », ouvert seulement la première fois.
- Réglages : l'état de l'appareil ne s'affiche que s'il y a un problème ; l'export CSV est dans un volet.

## Superset, sortie, durée (31/12/2026)
- Superset (A1, A2) : tous ses exercices sur la même page, et un appui note une série de chacun, d'un seul
  bloc. Le bouton dit « Valider la série 3 », jamais « tour ». Un
  exercice en retard est rattrapé seul (`prochainTour` dans `src/seance/deroulement.ts`). Deux exercices avec charge
  doivent tenir sans défiler en 402 x 778.
- « Quitter » est toujours visible en haut de la séance : pause, terminer, ou abandonner. Rien de noté : retour direct à
  l'accueil. Un abandon s'annule depuis l'accueil, tant qu'une autre séance n'a pas commencé.
- Une seule séance à la fois. En pause, l'accueil ne propose que de la reprendre ; au lancement suivant, elle se rouvre.
- Heures d'arrivée et de fin (`HH:MM`) : **choisies à la main, jamais remplies toutes seules**. L'arrivée au départ, la fin sur
  la page de fin, avec un bouton « Maintenant ». Facultatives, corrigibles ensuite. Sans les deux, pas de durée. Fin
  plus petite que l'arrivée : après minuit.
- Page de fin (`FinDeSeance.tsx`) : trois chiffres, ce qui est mieux que la dernière fois (`src/calculs/bilan.ts`, trois
  exercices au plus), les heures, une note repliée. Pas de liste. La séance n'est terminée qu'avec « Enregistrer la séance ».
  Une baisse n'y est jamais annoncée.

## Charte (31/12/2026)
- Les couleurs de Dash, dans les variables de `src/styles.css`. Fond bleu nuit. **Orange : agir, ou un progrès. Bleu : choisir,
  se repérer.** Une seule action orange pleine par écran. Texte foncé sur l'orange, pour rester lisible.
- Icônes en traits dessinées à la main (`src/composants/Icone.tsx`), toujours avec un mot ou un nom lu à voix haute.
- Une information qui ne sert pas à l'action en cours ne s'affiche pas.

## Hoplete et Dash (31/12/2026)
- Hoplete = hop (bond) + athlete. L'app suit la progression d'un **athlète** : force, sauts, sprints. Elle ne s'adresse pas à
  quelqu'un qui cherche seulement du muscle. Les textes et les exemples doivent le refléter.
- Mascotte : Dash, le lièvre de la fable. Il a perdu contre la tortue en comptant sur son talent ; il s'entraîne pour la
  revanche. Message : la régularité bat le talent. Longues jambes, corps fin, oreilles en arrière, bandeau, dossard 2,
  pointes ; bleu électrique et orange, comme l'app (l'orange a remplacé le jaune fluo le 31/12/2026). Jamais de gros muscles, et son corps ne change pas.
- Ce que Dash fait et dit : `src/seance/dash.ts`. Son décor suit le nombre de séances terminées et ne recule jamais :
  échauffement, piste (6), compétition (24), podium (60). Page de fin : il bondit. Séance du jour faite : il s'étire.
- Jour de repos : il dort. C'est un jour sans séance prévue si au moins une séance a un jour, sinon le lendemain d'une séance.
- Il taquine un peu (« La tortue s'est entraînée aujourd'hui. Je dis ça, je dis rien. »), les jours prévus seulement.
  Jamais après 14 jours de pause, ni après un abandon, ni pendant une série.
- Dessin : `outils/dash.mjs` (articulations, scènes, icône). `node outils/images.mjs` fabrique les fichiers.
- Icône : le visage de Dash, de face, en gros plan jusqu'aux quatre bords. Doux et minimaliste : oreilles, bandeau orange, deux
  grands yeux sombres, joues roses, museau, petit sourire. Ni dents, ni sourcils froncés, ni ombres.
  Un iPhone garde l'icône du jour de l'installation. Si le dessin change, changer aussi le nom des images (`public/dash-*.png`),
  sinon Safari peut ressortir l'ancienne.

## Modifier ses séances (31/12/2026)
- L'accueil sert à choisir une séance ou à en créer une, jamais à modifier : pas de crayon à côté des séances. « Créer une
  séance » y est sous « Autre séance », et en gros bouton orange tant qu'il n'y a aucune séance.
- On touche une séance, puis « Quitter » (à gauche) ou « Modifier » (à droite), en haut de la page de départ. « Modifier »
  change le nom, le jour, les exercices et l'échauffement, dans le programme et dans la séance ouverte (`modifierSeanceOuverte`).
- Séance libre, ou « refaire la dernière » si elle diffère du programme : « Modifier » ne vaut que pour cette fois, et l'éditeur
  le dit.
- Le même éditeur reste dans Réglages > « Mes séances ». « Remplacer » garde la place et la cible, pas la charge ni la consigne.
- Une séance est un plan : on ne crée pas de copie pour un exercice changé. Pendant la séance, « Changer », à côté du nom de
  l'exercice, ouvre une seule page : les exercices proches (`src/seance/proches.ts`), puis tous les autres, et « Passer cet
  exercice » en bas. Deux appuis dans les deux cas. Le bouton disparaît quand l'exercice est fini.
- Exercices proches : même mouvement, puis même muscle, huit au plus, jamais ceux de la séance. Un muscle trop large
  (« jambes ») est précisé grâce à la bibliothèque, sans modifier l'exercice.
- Remplacé après une première série : l'ancien garde ses séries, seul sur la page d'avant (`remplacePar`), et le nouveau ne
  prend que les séries qui restent. Pour les prochaines fois (`aRefaire`), seul le nouveau compte, avec le nombre d'origine.
- « Liste » puis « ⋯ » : ordre, remplacer, passer, superset, nombre de séries. Tout cela ne vaut que pour le jour.
- Page de fin : si la liste diffère du programme, « Séance modifiée » propose « Garder pour la suite » (`src/seance/garder.ts`),
  avec « Annuler ». Un exercice passé reste dans le programme.

## Progression utile dès le premier jour (31/12/2026)
- Sans séance terminée : ce que la page montrera (`CourbeAVenir.tsx`, sans faux chiffre), les points de départ du
  programme rangés par séance, et un gros bouton vers la séance. Une page ne reste jamais vide.
- Mini-courbe par exercice : la tendance sur 3 mois, sans axe.
- « Pas encore faits » : le reste du programme, replié sous la liste.
- Objectif : facultatif, un par exercice, écrit comme une série (« 100 kg x 5 »). On le compare à la meilleure charge faite pour
  au moins ce nombre de reps ; sans charge ni lest, au plus de reps ou de secondes (`src/calculs/objectif.ts`). Les compteurs
  partent du niveau actuel : l'app ne suggère jamais d'objectif. Atteint pendant une séance : annoncé une fois, en orange.
- Changer le type de charge ou la mesure d'un exercice efface son objectif.

## Les trois vues de Progression (02/01/2027)
Calculs dans `src/calculs/vueEnsemble.ts`, affichage dans `src/composants/Resume.tsx` et `TousRecords.tsx`.
- **Résumé**, affiché d'abord, répond à « est-ce que je progresse ? ». Dans l'ordre :
  - « Ma force » : 1RM estimé sur les grands mouvements (squat, soulevé de terre, tirage, développé). Pour chacun, l'exercice
    le plus pratiqué ces 3 derniers mois. Niveau = le meilleur des 4 semaines avant sa dernière séance : une séance légère ne
    le fait pas baisser. Comparé au poids du corps (barre, tractions, dips seulement : ni machine, ni haltère seul) et au
    meilleur niveau de toujours. La barre de progression n'apparaît que s'il reste du chemin.
  - « Ces 3 derniers mois » : exercices en progrès et records battus. Toucher un chiffre ouvre la liste qui l'explique.
    Un zéro ne s'affiche pas.
  - « Mes objectifs », s'il y en a.
  - « Ma régularité » : séances par semaine, 12 semaines au plus, du lundi au dimanche. Pas de semaines vides avant une reprise.
    La semaine en cours ne compte pas dans la moyenne.
  - « Mes muscles » : voir la section suivante. Les muscles à 0 s'affichent : c'est là que se voit un oubli.
- **Exercices** : ceux des 3 derniers mois, puis les plus anciens. Une seule séance en 3 mois : l'évolution se compte depuis la
  séance d'avant, avec sa date (« depuis 01/02/25 »). Sans cela, rien ne s'afficherait après une pause.
- **Records** : la meilleure série de chaque exercice, par famille, et les anciens records sans date. « Battus récemment »
  montre ceux des 3 derniers mois avec le gain (au plus un par exercice et par séance). Pas de filtre « Records » ailleurs.

## Mes muscles (02/01/2027)
Calculs dans `src/calculs/muscles.ts`, affichage dans `src/composants/MesMuscles.tsx`, muscles d'un exercice dans
`src/modele/muscles.ts`.
- But : voir les muscles laissés de côté. L'app informe, elle n'ajoute rien à la séance.
- Onze muscles suivis, sur 7 jours glissants. Objectif : 4 séries (le minimum utile selon les études) ; 10 est un simple repère
  pour prendre du muscle. Une série vaut 1 pour le muscle principal, une demie pour les autres. Un saut ne compte pas :
  ces études portent sur la musculation.
- Accueil : une seule ligne, sous la semaine, pour les muscles sans exercice dédié (muscle principal) depuis plus de 7 jours **et**
  sous 4 séries. Elle ne s'affiche pas au tout début, ni au retour d'une pause, où tout serait signalé. Pas de couleur d'alerte.
- « À compléter », puis « Objectif atteint ». Toucher un muscle montre d'où viennent ses séries, son dernier exercice dédié et les
  séances où il est prévu.
- `musclesDe` précise les mots larges des fichiers importés, sans modifier les données : bibliothèque d'abord, puis mouvement
  reconnu dans le nom. Un muscle déjà précis n'est jamais contredit. `autresGroupes` présent, même vide = choisi dans
  l'app : rien n'est complété.
- Exercice impossible à deviner : « Pas comptés : quel muscle ? » mène à sa fiche. Jamais de série perdue sans le dire.
- Développés, pompes et dips : triceps et épaules pour moitié. Tirages : biceps pour moitié.

## Accueil et jours (02/01/2027)
- De haut en bas : la date, la phrase de Dash, la semaine, les messages, les muscles laissés de côté, les séances. En bas, le gros bouton.
- Chaque séance peut avoir un jour (`jour` du modèle), choisi dans « Modifier » ou pour toutes d'un coup dans « Mes jours »
  (accueil tant qu'aucun jour n'est choisi, puis Réglages > « Mes séances »). Sans choix, le jour est lu au début du nom
  (« Lundi dos ») ; `null` = aucun jour, c'est voulu. Le calcul est dans `src/seance/duJour.ts`.
- Jour prévu : une seule séance en orange. Deux séances le même jour : celle qui attend depuis le plus longtemps, ce qui fait
  alterner A et B. Jour de repos : pas de bouton orange, mais « Prochaine séance ». Séance du jour faite : les autres sont
  repliées sous « Faire une autre séance ». Une seule séance sans jour : elle a le bouton orange tous les jours.
- Sous chaque séance : son jour et la dernière fois qu'elle a été faite. Une ancienne séance sans modèle est reconnue à son nom.
- La semaine : plein = fait, pointillé = prévu, cercle = aujourd'hui. Un jour prévu puis sauté redevient neutre.
- « Autre séance » regroupe les départs rares : refaire la dernière, séance libre, créer une séance.
- Page de départ : « Au programme » montre les exercices et leurs séries, sans avoir à ouvrir « Modifier ».
- Dash garde une taille fixe dans l'en-tête. Le nom de l'app et sa signature n'y sont que dans une app vide.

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
- [x] 2. Modèle de données, calculs et tests
- [x] 3. Écran Séance avec une première séance, sauvegarde JSON, en local sur PC
- [x] 4. GitHub, mise en ligne, installation sur iPhone
- [x] 5. Création et modification de séances dans l'app, autres modèles, import de l'historique (fichiers privés)
- [x] 6. Progression et records
- [x] 7. Historique, réglages, export CSV, rappel de sauvegarde, finitions

## Commandes
| Commande | Effet |
|---|---|
| `npm install` | installe les outils (une seule fois) |
| `npm run dev` | ouvre l'app en local : http://localhost:5173/cran/ |
| `npm test` | lance les tests |
| `npm run build` | fabrique la version à publier dans `dist/` |
| `npm run preview` | essaie cette version, mode hors ligne compris : http://localhost:4173/cran/ |
| `node outils/images.mjs` | redessine Dash et les icônes (avec Edge ou Chrome) |
| `npm run verifier` | contrôle les types puis lance les tests ; à faire avant chaque commit |

## Où se trouve quoi
| Dossier | Contenu |
|---|---|
| `src/modele/` | description des données, types de charge, familles et muscles, bibliothèque d'exercices, contrôle d'une série |
| `src/base/` | base locale `cran-base`, séances, programme (exercices et modèles), pesées, sauvegarde JSON, export CSV, rappel |
| `src/seance/` | séances du jour, Dash, ordre des exercices, exercices proches, changements à garder, exercices d'une séance passée, série proposée, dernière performance, recherche d'exercices |
| `src/ecrans/`, `src/composants/` | ce qui s'affiche |
| `exemples/` | programme fictif, qui sert aussi de modèle de fichier à importer |
| `src/calculs/` | 1RM estimé, poids du corps, heures et durées, points et axes des courbes, évolution, records, objectif, vue d'ensemble, séries par muscle, historique par mois, bilan de fin de séance, textes affichés |
| `src/fictif.ts` | données fictives pour les tests |
| `donnees-privees/*.test.ts` | tests privés, lancés seulement sur le PC |
