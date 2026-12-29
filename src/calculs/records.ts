import type { DateJour, Exercice, Seance, Serie } from '../modele/types'
import { chargeComparable, plusBasEstMieux } from './progression'

export const PALIERS_REPS = [1, 3, 5, 8, 10, 12] as const

export interface SerieDatee {
  date: DateJour
  serie: Serie
}

/** Séries d'un exercice qui comptent pour les records, de la plus ancienne à la plus récente. */
function seriesDatees(exercice: Exercice, seances: Seance[], series: Serie[]): SerieDatee[] {
  const dates = new Map(seances.map((s) => [s.id, s.date]))
  return series
    .filter((s) => s.exerciceId === exercice.id && !s.echauffement && dates.has(s.seanceId))
    .map((serie) => ({ serie, date: dates.get(serie.seanceId)! }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.serie.ordre - b.serie.ordre)
}

export interface LigneRecord {
  /** « Au moins ce nombre de reps ». */
  palier: number
  charge: number
  record: SerieDatee
}

/**
 * Meilleure charge soulevée pour au moins 1, 3, 5, 8, 10 et 12 reps. Une série de 6 compte donc
 * pour les paliers 1, 3 et 5. Pour un exercice assisté, la meilleure charge est la plus petite aide.
 * À égalité, la première date est gardée.
 */
export function recordsParReps(
  exercice: Exercice,
  seances: Seance[],
  series: Serie[],
): LigneRecord[] {
  if (exercice.mesure !== 'reps') return []
  const plusBas = plusBasEstMieux(exercice, 'meilleure-charge')
  const candidats = seriesDatees(exercice, seances, series)

  return PALIERS_REPS.flatMap((palier) => {
    let meilleur: LigneRecord | null = null
    for (const record of candidats) {
      const charge = chargeComparable(exercice, record.serie)
      if (charge === null || record.serie.reps! < palier) continue
      if (!meilleur || (plusBas ? charge < meilleur.charge : charge > meilleur.charge)) {
        meilleur = { palier, charge, record }
      }
    }
    return meilleur ? [meilleur] : []
  })
}

/**
 * Vrai si la série bat un record déjà établi : plus lourd qu'un palier du tableau, ou plus de reps
 * à la même charge. `anterieures` contient les séries notées avant elle.
 * La toute première séance d'un exercice n'annonce rien : tout y serait un record.
 */
export function estNouveauRecord(exercice: Exercice, serie: Serie, anterieures: Serie[]): boolean {
  const comparables = anterieures.filter((s) => s.exerciceId === exercice.id && !s.echauffement)
  if (serie.echauffement || !comparables.some((s) => s.seanceId !== serie.seanceId)) return false

  const quantite = (s: Serie) => s.reps ?? s.secondes ?? 0
  // Pour un exercice assisté, moins d'aide = mieux : on inverse le signe pour comparer.
  const signe = plusBasEstMieux(exercice, 'meilleure-charge') ? -1 : 1
  const niveau = (s: Serie) => signe * (chargeComparable(exercice, s) ?? 0)

  const q = quantite(serie)
  const n = niveau(serie)
  if (comparables.some((s) => niveau(s) >= n && quantite(s) >= q)) return false
  if (comparables.some((s) => niveau(s) === n)) return true

  const seuils = exercice.mesure === 'reps' ? PALIERS_REPS.filter((p) => p <= q) : [q]
  return seuils.some((seuil) => {
    const palier = comparables.filter((s) => quantite(s) >= seuil)
    return palier.length > 0 && palier.every((s) => niveau(s) < n)
  })
}

/** Série avec le plus de reps, ou la plus longue. Utile sans charge et au poids du corps. */
export function meilleureSerie(
  exercice: Exercice,
  seances: Seance[],
  series: Serie[],
): SerieDatee | null {
  const valeur = (r: SerieDatee) => r.serie.reps ?? r.serie.secondes ?? 0
  return seriesDatees(exercice, seances, series).reduce<SerieDatee | null>(
    (a, b) => (!a || valeur(b) > valeur(a) ? b : a),
    null,
  )
}
