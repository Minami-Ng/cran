import type { Exercice, Serie } from './types'

/** Renvoie le premier problème trouvé, en français, ou null si la série est correcte. */
export function problemeSerie(exercice: Exercice, serie: Serie): string | null {
  if (serie.exerciceId !== exercice.id) return "La série n'appartient pas à cet exercice."

  if (exercice.mesure === 'reps') {
    if (!Number.isInteger(serie.reps) || serie.reps! < 1) return 'Indique au moins 1 rep.'
    if (serie.secondes !== undefined) return 'Cet exercice se compte en reps, pas en secondes.'
  } else {
    if (!Number.isFinite(serie.secondes) || serie.secondes! <= 0) return 'Indique une durée en secondes.'
    if (serie.reps !== undefined) return 'Cet exercice se compte en secondes, pas en reps.'
  }

  if (serie.charge !== undefined) {
    if (exercice.typeCharge === 'sans-charge') return 'Cet exercice se fait sans charge.'
    if (!Number.isFinite(serie.charge) || serie.charge < 0) return 'La charge doit être positive.'
  }
  if (serie.cote && !exercice.parCote) return 'Cet exercice ne se fait pas côté par côté.'
  return null
}
