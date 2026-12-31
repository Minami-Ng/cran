# Hoplete

**Train for your next leap.**

Un carnet d'entraînement pour athlète, avec ses propres exercices, pensé pour être utilisé d'une main entre deux séries :

- noter une série identique à la précédente en un appui ;
- voir sa dernière performance sans la chercher ;
- savoir clairement si l'on progresse sur un exercice.

Une bibliothèque d'une centaine d'exercices courants, rangés par muscle, permet de commencer tout de suite. On peut aussi
créer les siens.

## État du projet
La première version est complète : séances, progression, historique et réglages.

L'app : https://minami-ng.github.io/cran/

## Installer sur iPhone
1. Ouvrir l'adresse ci-dessus dans Safari.
2. Toucher Partager, puis « Sur l'écran d'accueil ».
3. Ouvrir Hoplete depuis son icône, une première fois avec du réseau. L'app marche ensuite hors ligne.

Supprimer l'icône efface les données : sauvegardez-les d'abord depuis les réglages.

## Vos données restent chez vous
- Pas de compte, pas de serveur, pas de traceur.
- Tout est enregistré dans le téléphone, et l'app fonctionne sans réseau.
- Ce dépôt ne contient que le code et des données fictives.
- Comme rien n'est envoyé en ligne, la seule sauvegarde est le fichier créé depuis l'app (Réglages, « Sauvegarder mes
  données »). L'app le rappelle tous les 14 jours, s'il y a eu de nouvelles séances.

## Analyser ses séances
Réglages, « Tableau pour Excel ou Python », puis « Exporter en CSV » : un tableau avec une ligne par série, prêt pour Excel et Power BI en français.
En Python :

```python
import pandas as pd
series = pd.read_csv("hoplete-export-2026-01-06.csv", sep=";", decimal=",", parse_dates=["date"])
```

`charge_kg` dépend de `type_charge` :

| `type_charge` | `charge_kg` |
|---|---|
| Barre | total, barre comprise |
| Barre guidée (Smith) | total des disques, sans la barre |
| Haltères | poids d'un haltère |
| Machine ou poulie | valeur affichée |
| Poids du corps | lest ajouté |
| Assisté | aide : moins il y en a, mieux c'est |

`heure_debut`, `heure_fin` et `duree_min` concernent la séance entière : elles se répètent sur chacune de ses lignes,
et restent vides si les heures n'ont pas été choisies.

Quand les deux côtés sont notés séparément, `serie` a le même numéro à gauche et à droite.

## Lancer le projet
Il faut [Node.js](https://nodejs.org), le programme qui fait tourner les outils du projet.

```
npm install
npm run dev
```

La première commande installe les outils, la seconde ouvre l'app à l'adresse http://localhost:5173/cran/.
Au premier lancement, importez `exemples/programme-exemple.json` pour essayer avec une séance fictive.

`npm test` vérifie que tout fonctionne.
