import type { DateJour, Exercice, Pesee, Serie } from '../modele/types'
import { ecartEnJours } from './dates'

/** Au-delà, l'estimation n'est plus fiable. */
export const REPS_MAX = 10
const ECART_MAX_PESEE = 60

/**
 * 1RM estimé (formule d'Epley) : charge maximale soulevable une seule fois.
 * Pour 1 rep, c'est la charge elle-même. Au-delà de 10 reps, l'estimation n'est plus fiable : null.
 */
export function estimer1RM(charge: number, reps: number): number | null {
  if (!Number.isFinite(charge) || charge <= 0) return null
  if (!Number.isInteger(reps) || reps < 1 || reps > REPS_MAX) return null
  return reps === 1 ? charge : charge * (1 + reps / 30)
}

export interface PeseeUtilisee {
  valeur: number
  /** Vrai si la pesée date de plus de 60 jours avant ou après la séance. */
  approximatif: boolean
}

/** Pesée la plus proche d'une date. À égalité, la plus ancienne. Null si aucune pesée. */
export function peseeLaPlusProche(pesees: Pesee[], date: DateJour): PeseeUtilisee | null {
  let choisie: Pesee | null = null
  let ecartChoisi = Infinity
  for (const pesee of pesees) {
    const ecart = Math.abs(ecartEnJours(pesee.date, date))
    if (ecart < ecartChoisi || (ecart === ecartChoisi && pesee.date < choisie!.date)) {
      choisie = pesee
      ecartChoisi = ecart
    }
  }
  return choisie && { valeur: choisie.valeur, approximatif: ecartChoisi > ECART_MAX_PESEE }
}

export interface Estimation {
  /** 1RM estimé. Au poids du corps : poids du corps + lest. */
  total: number
  /** Au poids du corps seulement : la part de lest dans le total. */
  lest?: number
  /** Vrai si le poids du corps utilisé est trop éloigné dans le temps. */
  poidsApproximatif: boolean
}

/** 1RM estimé d'une série, ou null si l'exercice ou la série ne s'y prête pas. */
export function estimerSerie(
  exercice: Exercice,
  serie: Serie,
  date: DateJour,
  pesees: Pesee[],
): Estimation | null {
  if (serie.echauffement || exercice.mesure !== 'reps' || serie.reps === undefined) return null

  switch (exercice.typeCharge) {
    case 'assiste':
    case 'sans-charge':
      return null
    case 'poids-du-corps': {
      const pesee = peseeLaPlusProche(pesees, date)
      if (!pesee) return null
      const total = estimer1RM(pesee.valeur + (serie.charge ?? 0), serie.reps)
      if (total === null) return null
      return { total, lest: total - pesee.valeur, poidsApproximatif: pesee.approximatif }
    }
    default: {
      const total = serie.charge === undefined ? null : estimer1RM(serie.charge, serie.reps)
      return total === null ? null : { total, poidsApproximatif: false }
    }
  }
}
