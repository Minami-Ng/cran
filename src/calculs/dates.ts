import type { DateJour } from '../modele/types'

const MS_PAR_JOUR = 86_400_000

/** En UTC, tous les jours durent 24 h : le changement d'heure ne fausse pas les écarts. */
function enUTC(date: DateJour): number {
  const [a, m, j] = date.split('-').map(Number)
  return Date.UTC(a!, m! - 1, j!)
}

/** Date du jour sur cet appareil. */
export function dateDuJour(maintenant: Date = new Date()): DateJour {
  const deux = (n: number) => String(n).padStart(2, '0')
  return `${maintenant.getFullYear()}-${deux(maintenant.getMonth() + 1)}-${deux(maintenant.getDate())}`
}

/** Nombre de jours de `debut` à `fin` (négatif si `fin` est avant `debut`). */
export function ecartEnJours(debut: DateJour, fin: DateJour): number {
  return Math.round((enUTC(fin) - enUTC(debut)) / MS_PAR_JOUR)
}

/** Recule d'un nombre de mois. Le 31 mai moins 3 mois donne le dernier jour de février. */
export function reculerDeMois(date: DateJour, mois: number): DateJour {
  const [a, m, j] = date.split('-').map(Number)
  const dernierJour = new Date(Date.UTC(a!, m! - mois, 0)).getUTCDate()
  return new Date(Date.UTC(a!, m! - 1 - mois, Math.min(j!, dernierJour))).toISOString().slice(0, 10)
}
