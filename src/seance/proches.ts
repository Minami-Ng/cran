/** Exercices proposés pour en remplacer un autre. Fonctions pures. */
import { simplifier } from '../calculs/texte'
import { connuDeLaBibliotheque } from '../modele/bibliotheque'
import { familleDe, groupesDe } from '../modele/groupes'
import type { Exercice } from '../modele/types'

/** Mouvements parents, reconnus dans le nom. Le premier qui convient l'emporte : « Squat sauté » est un saut. */
const MOUVEMENTS = [
  ['mollet', 'cheville'],
  ['saut', 'bond', 'reception'],
  ['fente', 'montee sur banc', 'split squat', 'pistol'],
  ['squat', 'presse'],
  ['souleve de terre', 'good morning'],
  ['leg curl', 'nordic'],
  ['hip thrust', 'pont fessier', 'extension de hanche'],
  ['rowing', 'tirage horizontal', 'australienne'],
  ['traction', 'tirage vertical'],
  ['developpe', 'pompe', 'dips'],
  ['ecarte', 'pec deck'],
  ['curl'],
  ['extension triceps', 'extension nuque', 'barre au front'],
  ['elevation'],
  ['planche', 'hollow', 'dead bug', 'roue abdominale'],
  ['crunch', 'releve'],
]

/** Nom simplifié du mouvement (« squat », « souleve de terre »...), ou undefined s'il n'est pas reconnu. */
export function mouvementDe({ nom }: Pick<Exercice, 'nom'>): string | undefined {
  const texte = simplifier(nom)
  return MOUVEMENTS.find((mots) => mots.some((mot) => texte.includes(mot)))?.[0]
}

const MOTS_LARGES = ['jambes', 'bras', 'tronc']

/** Muscle principal. Un mot trop large (« jambes ») est précisé si la bibliothèque connaît l'exercice. */
export function musclePrecis(exercice: Exercice): string {
  const groupe = exercice.groupe.toLowerCase()
  if (!MOTS_LARGES.includes(groupe)) return groupe
  const connu = connuDeLaBibliotheque(exercice)
  return (connu && groupesDe(connu).find((g) => familleDe(g) === familleDe(groupe))) ?? groupe
}

/**
 * Exercices qui peuvent en remplacer un autre : même mouvement d'abord, puis même muscle ; à égalité, les miens
 * avant ceux de la bibliothèque. Jamais ceux qui sont déjà dans la séance.
 */
export function exercicesProches(
  ancien: Exercice,
  miens: Exercice[],
  autres: Exercice[],
  dansLaSeance: string[],
  nombre = 8,
): Exercice[] {
  const famille = familleDe(ancien.groupe)
  const muscle = musclePrecis(ancien)
  const mouvement = mouvementDe(ancien)
  const proximite = (e: Exercice) => {
    if (famille === null || familleDe(e.groupe) !== famille) return 0
    return (mouvement && mouvementDe(e) === mouvement ? 2 : 0) + (musclePrecis(e) === muscle ? 1 : 0)
  }
  return [...miens.map((e) => ({ e, mien: 1 })), ...autres.map((e) => ({ e, mien: 0 }))]
    .filter(({ e }) => e.id !== ancien.id && !dansLaSeance.includes(e.id))
    .map((candidat) => ({ ...candidat, points: proximite(candidat.e) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points || b.mien - a.mien || a.e.nom.localeCompare(b.e.nom, 'fr'))
    .slice(0, nombre)
    .map(({ e }) => e)
}
