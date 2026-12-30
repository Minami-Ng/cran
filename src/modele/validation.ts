import type { DateJour, Exercice, Serie } from './types'

/** Faux quand « rien » a un sens : sans charge, sans lest ou sans aide. */
export const chargeObligatoire = (exercice: Exercice): boolean =>
  !['sans-charge', 'poids-du-corps', 'assiste'].includes(exercice.typeCharge)

/** Problème d'une date choisie à la main, en français, ou null si elle convient. */
export function problemeDate(date: string, aujourdhui: DateJour): string | null {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return 'Choisis une date.'
  return date > aujourdhui ? "Cette date n'est pas encore passée." : null
}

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
