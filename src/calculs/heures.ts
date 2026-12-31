import type { Heure } from '../modele/types'

const enMinutes = (heure: Heure): number => {
  const [h, m] = heure.split(':').map(Number)
  return h! * 60 + m!
}

/** « 18:05 », à l'heure du téléphone. */
export function heureDe(instant: number): Heure {
  const d = new Date(instant)
  return [d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':')
}

/** Minutes entre deux heures. Une fin plus petite que le début est le lendemain : 23:30 à 00:15 fait 45 minutes. */
export function dureeEnMinutes({ heureDebut, heureFin }: { heureDebut?: Heure; heureFin?: Heure }): number | null {
  if (!heureDebut || !heureFin) return null
  return (enMinutes(heureFin) - enMinutes(heureDebut) + 1440) % 1440
}

/** « 45 min », « 1 h 07 ». */
export function formaterDuree(minutes: number): string {
  const heures = Math.floor(minutes / 60)
  return heures === 0 ? `${minutes} min` : `${heures} h ${String(minutes % 60).padStart(2, '0')}`
}

/** « 18 h 05 ». */
export const formaterHeure = (heure: Heure): string => heure.replace(':', ' h ')
