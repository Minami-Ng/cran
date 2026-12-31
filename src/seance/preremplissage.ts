import { parDate } from '../calculs/dates'
import type { Cote, DateJour, Exercice, ExerciceDeSeance, Seance, Serie } from '../modele/types'
import { coteEnAttente, parRang } from './deroulement'

export interface Performance {
  date: DateJour
  /** Séries de travail, dans l'ordre. */
  series: Serie[]
}

/** Dernière séance, autre que celle en cours, où l'exercice a été fait. */
export function dernierePerformance(
  exerciceId: string,
  seances: Seance[],
  series: Serie[],
  seanceEnCours: Seance,
): Performance | null {
  const travail = series.filter((s) => s.exerciceId === exerciceId && !s.echauffement)
  const avecSeries = new Set(travail.map((s) => s.seanceId))
  const derniere = seances
    .filter((s) => s.id !== seanceEnCours.id && avecSeries.has(s.id) && s.date <= seanceEnCours.date)
    .sort(parDate)
    .at(-1)
  if (!derniere) return null
  return {
    date: derniere.date,
    series: travail.filter((s) => s.seanceId === derniere.id).sort((a, b) => a.ordre - b.ordre),
  }
}

const quantite = (serie: Serie | undefined): number | undefined => serie?.reps ?? serie?.secondes

export interface Saisie {
  /** Absente tant qu'aucune charge n'est connue. */
  charge?: number
  /** Reps ou secondes selon l'exercice. */
  quantite: number
}

/** Sans lest ou sans aide, la charge vaut 0 : il n'y a rien à demander. */
export const avecChargeParDefaut = (exercice: Exercice, saisie: Saisie): Saisie =>
  saisie.charge === undefined && ['poids-du-corps', 'assiste'].includes(exercice.typeCharge)
    ? { ...saisie, charge: 0 }
    : saisie

/**
 * Valeurs proposées pour la prochaine série : celles de la série de même rang la dernière fois.
 * Exception : si la charge a été changée aujourd'hui alors qu'elle était constante la dernière fois,
 * la nouvelle charge est gardée, pour ne pas avoir à la corriger à chaque série.
 */
export function preremplir(
  prevu: ExerciceDeSeance,
  derniereFois: Serie[],
  aujourdhui: Serie[],
  cote: Cote | null,
): Saisie {
  const avant = parRang(derniereFois)
  const faits = parRang(aujourdhui)
  const choisir = (rang: Serie[] | undefined): Serie | undefined =>
    rang?.find((s) => s.cote === cote) ?? rang?.[0]

  // Premier côté déjà fait : on propose la même charge pour l'autre.
  const autreCote = cote !== null && coteEnAttente(aujourdhui) === cote ? faits.at(-1)![0]! : null
  if (autreCote) {
    const reference = avant[faits.length - 1]?.find((s) => s.cote === cote) ?? autreCote
    return { charge: autreCote.charge, quantite: quantite(reference) ?? prevu.cibleMin }
  }

  const rang = faits.length
  const reference = choisir(avant[rang])
  const referencePrecedente = choisir(avant[rang - 1])
  const precedente = choisir(faits[rang - 1])

  let charge: number | undefined
  if (!precedente) {
    charge = reference ? reference.charge : prevu.chargeDepart
  } else if (reference && referencePrecedente && reference.charge !== referencePrecedente.charge) {
    charge = reference.charge
  } else {
    charge = precedente.charge
  }

  return { charge, quantite: quantite(reference ?? precedente) ?? prevu.cibleMin }
}
