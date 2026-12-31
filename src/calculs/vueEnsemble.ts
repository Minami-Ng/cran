import type { DateJour, Exercice, ExercicePrevu, ModeleSeance, Seance } from '../modele/types'
import { reculerDeMois } from './dates'
import { estNouveauRecord } from './records'
import type { Suivi } from './suivi'

export interface VueEnsemble {
  /** Séances terminées. */
  seances: number
  /** Exercices en progrès. */
  enProgres: number
  /** Records battus : au plus un par exercice et par séance. */
  records: number
  /** Exercices qui ont un record sur la période. */
  avecRecord: Set<string>
}

/** Bilan des 3 derniers mois, la même période que l'évolution affichée pour chaque exercice. */
export function vueEnsemble(suivis: Iterable<Suivi>, seances: Seance[], aujourdhui: DateJour): VueEnsemble {
  const debut = reculerDeMois(aujourdhui, 3)
  const recentes = new Set(
    seances.filter((s) => s.terminee && s.date >= debut && s.date <= aujourdhui).map((s) => s.id),
  )
  const bilan: VueEnsemble = { seances: recentes.size, enProgres: 0, records: 0, avecRecord: new Set() }
  for (const { exercice, seances: rangees, series, evolution } of suivis) {
    if (evolution?.sens === 'mieux') bilan.enProgres++
    const parSeance = Map.groupBy(series, (s) => s.seanceId)
    const avant: Suivi['series'] = []
    for (const { id } of rangees) {
      const siennes = parSeance.get(id) ?? []
      // Une série de plus que la précédente, le même jour, ne compte pas deux fois.
      if (recentes.has(id) && siennes.some((s) => estNouveauRecord(exercice, s, avant))) {
        bilan.records++
        bilan.avecRecord.add(exercice.id)
      }
      avant.push(...siennes)
    }
  }
  return bilan
}

export interface APrevoir {
  modele: ModeleSeance
  exercices: { exercice: Exercice; prevu: ExercicePrevu }[]
}

/** Exercices du programme jamais faits, rangés par séance. Un exercice présent deux fois n'apparaît qu'une fois. */
export function pasEncoreFaits(
  modeles: ModeleSeance[],
  exercices: Map<string, Exercice>,
  estFait: (exerciceId: string) => boolean,
): APrevoir[] {
  const vus = new Set<string>()
  return modeles.flatMap((modele) => {
    const siens = modele.exercices.flatMap((prevu) => {
      const exercice = exercices.get(prevu.exerciceId)
      if (!exercice || estFait(exercice.id) || vus.has(exercice.id)) return []
      vus.add(exercice.id)
      return { exercice, prevu }
    })
    return siens.length ? [{ modele, exercices: siens }] : []
  })
}
