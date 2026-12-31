import type { DateJour, Exercice, Objectif, Seance, Serie } from '../modele/types'
import { parDate } from './dates'
import { formaterCharge, formaterNombre, resumerSeries } from './format'
import { chargeComparable, plusBasEstMieux } from './progression'

const quantite = (serie: Serie): number => serie.reps ?? serie.secondes ?? 0

/** Sans charge, ou au poids du corps sans lest visé : on compte les reps ou les secondes. */
const enQuantite = (exercice: Exercice, objectif: Objectif): boolean =>
  exercice.typeCharge === 'sans-charge' || (exercice.typeCharge === 'poids-du-corps' && !objectif.charge)

/** Vrai si la charge vaut au moins celle visée. Pour un exercice assisté : pas plus d'aide que prévu. */
function assezLourd(exercice: Exercice, objectif: Objectif, serie: Serie): boolean {
  if (enQuantite(exercice, objectif)) return true
  const charge = chargeComparable(exercice, serie)
  if (charge === null) return false
  const visee = objectif.charge ?? 0
  return plusBasEstMieux(exercice, 'meilleure-charge') ? charge <= visee : charge >= visee
}

/** Vrai si cette série atteint l'objectif : assez lourde, et assez longue. */
export const atteint = (exercice: Exercice, serie: Serie): boolean =>
  exercice.objectif !== undefined &&
  !serie.echauffement &&
  quantite(serie) >= exercice.objectif.quantite &&
  assezLourd(exercice, exercice.objectif, serie)

/** « 100 kg x 5 », « +20 kg x 3 », « 15 reps », « 60 s ». */
export const texteObjectif = (exercice: Exercice, objectif: Objectif): string =>
  resumerSeries(exercice, [{ charge: objectif.charge, [exercice.mesure]: objectif.quantite }])

export interface EtatObjectif {
  /** Première date où il a été atteint. */
  atteintLe: DateJour | null
  /** Le mieux fait jusqu'ici dans les mêmes conditions. Null si l'on n'a jamais fait autant de reps. */
  actuel: number | null
  /** Part du chemin, de 0 à 1. Null quand une part n'a pas de sens (aide, ou rien à comparer). */
  part: number | null
  /** « Pour 5 reps, tu en es à 95 kg : encore 5 kg. » Sans intérêt une fois l'objectif atteint. */
  texte: string
}

/**
 * Où l'on en est d'un objectif « charge x reps » : la meilleure charge faite pour au moins ce nombre de reps.
 * Sans charge visée : le plus de reps, ou la plus longue durée.
 */
export function etatObjectif(
  exercice: Exercice,
  objectif: Objectif,
  seances: Seance[],
  series: Serie[],
): EtatObjectif {
  const rangs = new Map(seances.toSorted(parDate).map((s, i) => [s.id, { rang: i, date: s.date }]))
  const siennes = series
    .filter((s) => s.exerciceId === exercice.id && !s.echauffement && rangs.has(s.seanceId))
    .sort((a, b) => rangs.get(a.seanceId)!.rang - rangs.get(b.seanceId)!.rang || a.ordre - b.ordre)
  const reussie = siennes.find((s) => atteint({ ...exercice, objectif }, s))
  const atteintLe = reussie ? rangs.get(reussie.seanceId)!.date : null
  const secondes = exercice.mesure === 'secondes'

  if (enQuantite(exercice, objectif)) {
    const actuel = siennes.length ? Math.max(...siennes.map(quantite)) : null
    const unite = (n: number) => `${formaterNombre(n)} ${secondes ? 's' : n > 1 ? 'reps' : 'rep'}`
    return {
      atteintLe,
      actuel,
      part: actuel === null ? null : Math.min(1, actuel / objectif.quantite),
      texte:
        actuel === null
          ? 'Pas encore fait.'
          : `Tu en es à ${unite(actuel)} : encore ${unite(Math.max(0, objectif.quantite - actuel))}.`,
    }
  }

  const visee = objectif.charge ?? 0
  const plusBas = plusBasEstMieux(exercice, 'meilleure-charge')
  const duree = `${objectif.quantite} ${secondes ? 's' : objectif.quantite > 1 ? 'reps' : 'rep'}`
  const charges = siennes
    .filter((s) => quantite(s) >= objectif.quantite)
    .map((s) => chargeComparable(exercice, s))
    .filter((c) => c !== null)
  if (charges.length === 0) {
    return {
      atteintLe,
      actuel: null,
      part: null,
      texte: siennes.length ? `Pas encore de série de ${duree} ou plus.` : 'Pas encore fait.',
    }
  }
  const actuel = plusBas ? Math.min(...charges) : Math.max(...charges)
  return {
    atteintLe,
    actuel,
    part: plusBas ? null : Math.min(1, actuel / visee),
    texte: plusBas
      ? `Pour ${duree}, tu en es à ${formaterCharge(actuel)} d'aide : encore ${formaterCharge(Math.max(0, actuel - visee))} à enlever.`
      : `Pour ${duree}, tu en es à ${formaterCharge(actuel)} : encore ${formaterCharge(Math.max(0, visee - actuel))}.`,
  }
}
