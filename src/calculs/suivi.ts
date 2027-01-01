import type { DateJour, Exercice, Pesee, Seance, Serie } from '../modele/types'
import {
  evolution3Mois,
  evolutionDepuisAvant,
  indicateursPour,
  plusBasEstMieux,
  pointsParSeance,
  type Evolution,
  type Indicateur,
  type Point,
} from './progression'

export interface Suivi {
  exercice: Exercice
  /** Séances terminées, de la plus ancienne à la plus récente. */
  seances: Seance[]
  /** Séries de travail de cet exercice, dans des séances terminées. */
  series: Serie[]
  derniere: { date: DateJour; series: Serie[] }
  /** Les courbes possibles, la plus parlante en premier. Chacune peut n'avoir aucun point. */
  courbes: {
    indicateur: Indicateur
    points: Point[]
    /** Sur 3 mois, ou depuis la séance d'avant s'il n'y en a qu'une sur cette période. */
    evolution: Evolution | null
    /** Vrai si l'évolution se lit sur 3 mois. */
    sur3Mois: boolean
  }[]
  /** Courbe affichée par défaut : la première qui a des points. */
  indicateur: Indicateur
  evolution: Evolution | null
  sur3Mois: boolean
}

interface Donnees {
  exercices: Exercice[]
  /** Rangées de la plus ancienne à la plus récente. */
  seances: Seance[]
  series: Serie[]
  pesees: Pesee[]
}

/**
 * Rassemble ce qu'il faut pour suivre chaque exercice déjà fait, du plus récent au plus ancien.
 * La séance en cours est mise de côté : à moitié faite, elle ressemblerait à une baisse.
 */
export function suivre({ exercices, seances, series, pesees }: Donnees, aujourdhui: DateJour): Map<string, Suivi> {
  const terminees = seances.filter((s) => s.terminee)
  const rang = new Map(terminees.map((s, i) => [s.id, i]))
  const parExercice = new Map<string, Serie[]>()
  for (const serie of series) {
    if (serie.echauffement || !rang.has(serie.seanceId)) continue
    const liste = parExercice.get(serie.exerciceId)
    if (liste) liste.push(serie)
    else parExercice.set(serie.exerciceId, [serie])
  }

  const suivis: (Suivi & { rang: number; ordre: number })[] = []
  for (const exercice of exercices) {
    const siennes = parExercice.get(exercice.id)
    if (!siennes) continue
    const rangDernier = Math.max(...siennes.map((s) => rang.get(s.seanceId)!))
    const derniereSeance = terminees[rangDernier]!
    const dernieresSeries = siennes.filter((s) => s.seanceId === derniereSeance.id).sort((a, b) => a.ordre - b.ordre)
    const courbes = indicateursPour(exercice, siennes).map((indicateur) => {
      const points = pointsParSeance(exercice, indicateur, terminees, siennes, pesees)
      const plusBas = plusBasEstMieux(exercice, indicateur)
      const surPeriode = evolution3Mois(points, aujourdhui, plusBas)
      return {
        indicateur,
        points,
        evolution: surPeriode ?? evolutionDepuisAvant(points, plusBas),
        sur3Mois: surPeriode !== null,
      }
    })
    const parDefaut = courbes.find((c) => c.points.length > 0) ?? courbes[0]!
    suivis.push({
      exercice,
      seances: terminees,
      series: siennes,
      derniere: { date: derniereSeance.date, series: dernieresSeries },
      courbes,
      indicateur: parDefaut.indicateur,
      evolution: parDefaut.evolution,
      sur3Mois: parDefaut.sur3Mois,
      rang: rangDernier,
      ordre: dernieresSeries[0]!.ordre,
    })
  }
  suivis.sort((a, b) => b.rang - a.rang || a.ordre - b.ordre)
  return new Map(suivis.map((s) => [s.exercice.id, s]))
}
