import type { DateJour } from '../modele/types'
import { avancerDeJours, ecartEnJours } from './dates'

/** Au-delà de 4 semaines entre deux séances, la courbe montre une pause. */
const JOURS_DE_PAUSE = 28

/** Nombre de jours entre deux séances si c'est une longue pause, sinon 0. */
export function pauseEntre(avant: DateJour, apres: DateJour): number {
  const jours = ecartEnJours(avant, apres)
  return jours > JOURS_DE_PAUSE ? jours : 0
}

/**
 * Graduations rondes qui encadrent les valeurs. L'axe couvre au moins 10 % de la plus grande valeur :
 * sinon, un écart de 500 g ressemblerait à un bond. `entieres` : pour des reps ou des secondes.
 */
export function graduations(valeurs: number[], entieres = false): number[] {
  const min = Math.min(...valeurs)
  const max = Math.max(...valeurs)
  const manque = Math.max(max * 0.1, 1) - (max - min)
  const bas = Math.max(0, min - Math.max(0, manque) / 2)
  const haut = max + Math.max(0, manque) / 2
  const pasIdeal = (haut - bas) / 4
  const puissance = 10 ** Math.floor(Math.log10(pasIdeal))
  const pas = [1, 2, 2.5, 5, 10, 20]
    .map((m) => m * puissance)
    .find((p) => p >= pasIdeal * 0.999 && (!entieres || (p >= 1 && Number.isInteger(p))))!
  const premier = Math.floor(bas / pas + 1e-6)
  const dernier = Math.max(Math.ceil(haut / pas - 1e-6), premier + 1)
  return Array.from({ length: dernier - premier + 1 }, (_, i) => Number(((premier + i) * pas).toFixed(2)))
}

export interface GraduationDate {
  date: DateJour
  texte: string
}

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

/** Repères de l'axe des dates : des jours sur une courte période, des débuts de mois au-delà. */
export function graduationsDates(debut: DateJour, fin: DateJour, maximum = 4): GraduationDate[] {
  const duree = ecartEnJours(debut, fin)
  if (duree <= 90) {
    const pas = [1, 2, 3, 7, 14, 21, 30].find((p) => Math.floor(duree / p) < maximum)!
    return Array.from({ length: Math.floor(duree / pas) + 1 }, (_, i) => {
      const date = avancerDeJours(debut, i * pas)
      return { date, texte: `${date.slice(8)}/${date.slice(5, 7)}` }
    })
  }
  const rangDuMois = (date: DateJour) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1
  const premier = rangDuMois(debut) + (debut.endsWith('-01') ? 0 : 1)
  const dernier = rangDuMois(fin)
  for (const pas of [1, 2, 3, 6, 12, 24, 60, 120]) {
    const depart = Math.ceil(premier / pas) * pas
    if ((dernier - depart) / pas >= maximum) continue
    const rangs = Array.from({ length: Math.max(0, Math.floor((dernier - depart) / pas) + 1) }, (_, i) => depart + i * pas)
    return rangs.map((rang) => {
      const annee = Math.floor(rang / 12)
      const mois = rang % 12
      return { date: `${annee}-${String(mois + 1).padStart(2, '0')}-01`, texte: `${MOIS[mois]} ${String(annee).slice(2)}` }
    })
  }
  return []
}

/** Rang de la position la plus proche. À égalité (deux séances le même jour), la dernière. */
export function plusProche(positions: number[], x: number): number {
  let choisi = 0
  positions.forEach((p, i) => {
    if (Math.abs(p - x) <= Math.abs(positions[choisi]! - x)) choisi = i
  })
  return choisi
}
