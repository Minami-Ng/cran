import type { Exercice, Seance, Serie } from '../modele/types'
import { dernierePerformance } from '../seance/preremplissage'
import { formaterCharge, formaterNombre } from './format'
import { chargeComparable, plusBasEstMieux } from './progression'

export interface Progres {
  exercice: Exercice
  /** « +2,5 kg », « +2 reps ». */
  gain: string
}

const quantite = (series: Serie[]) =>
  // Une série notée d'un seul côté compte pour moitié.
  series.reduce((total, s) => total + (s.reps ?? s.secondes ?? 0) / (s.cote ? 2 : 1), 0)

/** Ce qui a progressé d'une fois à l'autre : la charge d'abord, sinon les reps à cette charge. Null sans progrès. */
export function gainEntre(exercice: Exercice, avant: Serie[], apres: Serie[]): string | null {
  const signe = plusBasEstMieux(exercice, 'meilleure-charge') ? -1 : 1
  const meilleure = (series: Serie[]) => {
    const charges = series.map((s) => chargeComparable(exercice, s)).filter((c) => c !== null)
    return charges.length ? signe * Math.max(...charges.map((c) => signe * c)) : null
  }
  const [chargeAvant, chargeApres] = [meilleure(avant), meilleure(apres)]
  if (chargeAvant !== null && chargeApres !== null && chargeAvant !== chargeApres) {
    const ecart = Math.abs(chargeApres - chargeAvant)
    if (signe * (chargeApres - chargeAvant) < 0) return null
    return signe > 0 ? `+${formaterCharge(ecart)}` : `${formaterCharge(ecart)} d'aide en moins`
  }
  const aCetteCharge = (series: Serie[]) => quantite(series.filter((s) => chargeComparable(exercice, s) === chargeApres))
  const ecart = aCetteCharge(apres) - aCetteCharge(avant)
  if (ecart <= 0) return null
  return `+${formaterNombre(ecart)} ${exercice.mesure === 'secondes' ? 's' : ecart < 2 ? 'rep' : 'reps'}`
}

/** Exercices mieux réussis que la fois d'avant. Une baisse n'est pas annoncée. */
export function progresDeLaSeance(
  { exercices, seances, series }: { exercices: Map<string, Exercice>; seances: Seance[]; series: Serie[] },
  seance: Seance,
): Progres[] {
  return seance.exercices.flatMap(({ exerciceId }) => {
    const exercice = exercices.get(exerciceId)
    const avant = dernierePerformance(exerciceId, seances, series, seance)
    const apres = series.filter((s) => s.seanceId === seance.id && s.exerciceId === exerciceId && !s.echauffement)
    if (!exercice || !avant || apres.length === 0) return []
    const gain = gainEntre(exercice, avant.series, apres)
    return gain ? [{ exercice, gain }] : []
  })
}
