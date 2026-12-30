import { dateDuJour, ecartEnJours } from '../calculs/dates'
import type { Seance } from '../modele/types'

/**
 * Moment de la dernière sauvegarde, en millisecondes. Rangé à part de la base : il concerne cet appareil,
 * et ne doit pas partir dans le fichier de sauvegarde.
 */
const CLE = 'cran-derniere-sauvegarde'
const JOURS_ENTRE_SAUVEGARDES = 14

export function derniereSauvegarde(): number | null {
  return Number(localStorage.getItem(CLE)) || null
}

export function noterSauvegarde(moment: number = Date.now()): void {
  localStorage.setItem(CLE, String(moment))
}

const jour = (moment: number) => dateDuJour(new Date(moment))

/**
 * Vrai s'il faut proposer une sauvegarde : au moins 14 jours depuis la dernière (ou, s'il n'y en a jamais eu,
 * depuis la première séance notée dans l'app) et une nouvelle séance depuis. Une pause ne déclenche donc rien.
 */
export function sauvegardeConseillee(seances: Seance[], derniere: number | null, maintenant = Date.now()): boolean {
  const creations = seances.map((s) => s.creeLe).filter((c) => c !== undefined)
  if (!creations.some((c) => c > (derniere ?? 0))) return false
  const depuis = derniere ?? Math.min(...creations)
  return ecartEnJours(jour(depuis), jour(maintenant)) >= JOURS_ENTRE_SAUVEGARDES
}
