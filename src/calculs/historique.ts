import type { DateJour, Seance, Serie } from '../modele/types'
import { parDate } from './dates'

export interface SeancePassee {
  seance: Seance
  /** Séries de la séance, dans l'ordre ; seulement celles de l'exercice choisi s'il y a un filtre. */
  series: Serie[]
}

export interface MoisPasse {
  /** « 2026-01 ». */
  cle: string
  /** Un jour de ce mois, pour écrire son nom. */
  date: DateJour
  seances: SeancePassee[]
}

/** Séances terminées, de la plus récente à la plus ancienne, regroupées par mois. */
export function parMois(seances: Seance[], series: Serie[], exerciceId: string | null = null): MoisPasse[] {
  const parSeance = Map.groupBy(
    series.filter((s) => exerciceId === null || s.exerciceId === exerciceId),
    (s) => s.seanceId,
  )
  const mois: MoisPasse[] = []
  for (const seance of seances.filter((s) => s.terminee).sort(parDate).reverse()) {
    const siennes = parSeance.get(seance.id) ?? []
    if (exerciceId !== null && siennes.length === 0) continue
    const cle = seance.date.slice(0, 7)
    if (mois.at(-1)?.cle !== cle) mois.push({ cle, date: seance.date, seances: [] })
    mois.at(-1)!.seances.push({ seance, series: siennes.sort((a, b) => a.ordre - b.ordre) })
  }
  return mois
}

/** Séries d'une séance regroupées par exercice, dans l'ordre où ils ont été faits. */
export function parExercice(series: Serie[]): { exerciceId: string; series: Serie[] }[] {
  const groupes = Map.groupBy(
    series.toSorted((a, b) => a.ordre - b.ordre),
    (s) => s.exerciceId,
  )
  return [...groupes].map(([exerciceId, siennes]) => ({ exerciceId, series: siennes }))
}
