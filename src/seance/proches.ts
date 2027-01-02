/** Exercices proposés pour en remplacer un autre. Fonctions pures. */
import { familleDe } from '../modele/groupes'
import { mouvementDe, musclesDe } from '../modele/muscles'
import type { Exercice } from '../modele/types'

/** Muscle principal, précisé s'il est trop large (« jambes »), sans quitter la famille choisie. */
export function musclePrecis(exercice: Exercice): string {
  const famille = familleDe(exercice.groupe)
  return musclesDe(exercice).find((g) => familleDe(g) === famille) ?? exercice.groupe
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
