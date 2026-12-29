# Cran

**Chaque séance, un cran de plus.**

Un carnet de musculation personnel, pensé pour être utilisé d'une main entre deux séries :

- noter une série identique à la précédente en un appui ;
- voir sa dernière performance sans la chercher ;
- savoir clairement si l'on progresse sur un exercice.

## État du projet
En construction. On peut créer ses exercices et ses séances, les noter et les sauvegarder.
Les courbes et l'historique arrivent ensuite.

L'app : https://minami-ng.github.io/cran/

## Installer sur iPhone
1. Ouvrir l'adresse ci-dessus dans Safari.
2. Toucher Partager, puis « Sur l'écran d'accueil ».
3. Ouvrir Cran depuis son icône, une première fois avec du réseau. L'app marche ensuite hors ligne.

Supprimer l'icône efface les données : exportez-les d'abord depuis les réglages.

## Vos données restent chez vous
- Pas de compte, pas de serveur, pas de traceur.
- Tout est enregistré dans le téléphone, et l'app fonctionne sans réseau.
- Ce dépôt ne contient que le code et des données fictives.
- Comme rien n'est envoyé en ligne, la seule sauvegarde est l'export fait depuis l'app.

## Lancer le projet
Il faut [Node.js](https://nodejs.org), le programme qui fait tourner les outils du projet.

```
npm install
npm run dev
```

La première commande installe les outils, la seconde ouvre l'app à l'adresse http://localhost:5173/cran/.
Au premier lancement, importez `exemples/programme-exemple.json` pour essayer avec une séance fictive.

`npm test` vérifie que tout fonctionne.
