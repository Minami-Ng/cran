/**
 * Séries par muscle sur 7 jours, et muscles laissés de côté. Fonctions pures.
 * Repères : revues d'études sur la musculation (4 séries par semaine au minimum, 10 pour prendre du muscle).
 */
import { MUSCLES_SUIVIS, estPrecis, estUnSaut, musclesDe, type Muscle } from '../modele/muscles'
import type { DateJour, Exercice, ModeleSeance, Seance, Serie } from '../modele/types'
import { ecartEnJours } from './dates'

export const OBJECTIF_SERIES = 4
export const REPERE_SERIES = 10
const JOURS = 7

export interface Travail {
  exercice: Exercice
  /** Séries faites. */
  series: number
  /** Ce qu'elles valent pour ce muscle : la moitié s'il n'est que secondaire. */
  compte: number
}

export interface EtatMuscle {
  muscle: Muscle
  /** Total sur 7 jours, demi-séries comprises. */
  series: number
  /** D'où il vient, le plus gros d'abord. */
  travail: Travail[]
  /** Dernier exercice dont c'est le muscle principal. */
  dernier?: { exercice: Exercice; date: DateJour }
}

export interface BilanMuscles {
  muscles: EtatMuscle[]
  /** Faits ces 7 derniers jours, mais avec un muscle trop large pour être comptés. */
  aPreciser: Exercice[]
  /** À signaler sur l'accueil : le moins de séries d'abord, puis le plus ancien. */
  oublies: EtatMuscle[]
}

/** Ces repères viennent d'études sur la musculation : un saut n'est pas une série de musculation. */
const compte = (exercice: Exercice) => !estUnSaut(exercice)

interface Donnees {
  exercices: Exercice[]
  seances: Seance[]
  series: Serie[]
}

export function bilanDesMuscles({ exercices, seances, series }: Donnees, aujourdhui: DateJour): BilanMuscles {
  const dates = new Map(seances.filter((s) => s.terminee && s.date <= aujourdhui).map((s) => [s.id, s.date]))
  const ancien = (date: DateJour) => ecartEnJours(date, aujourdhui)
  const parExercice = Map.groupBy(
    series.filter((s) => !s.echauffement && dates.has(s.seanceId)),
    (s) => s.exerciceId,
  )
  const etats = new Map<string, EtatMuscle>(MUSCLES_SUIVIS.map((muscle) => [muscle, { muscle, series: 0, travail: [] }]))
  const aPreciser: Exercice[] = []

  for (const exercice of exercices.filter(compte)) {
    const siennes = parExercice.get(exercice.id)
    if (!siennes) continue
    const date = siennes.map((s) => dates.get(s.seanceId)!).reduce((a, b) => (b > a ? b : a))
    // Gauche et droite notées séparément : une seule série.
    const nombre = siennes
      .filter((s) => ancien(dates.get(s.seanceId)!) < JOURS)
      .reduce((n, s) => n + (s.cote ? 0.5 : 1), 0)
    const muscles = musclesDe(exercice)
    if (nombre > 0 && !estPrecis(muscles[0])) aPreciser.push(exercice)
    muscles.forEach((muscle, rang) => {
      const etat = etats.get(muscle)
      if (!etat) return
      if (nombre > 0) {
        const vaut = rang === 0 ? nombre : nombre / 2
        etat.series += vaut
        etat.travail.push({ exercice, series: nombre, compte: vaut })
      }
      if (rang === 0 && (!etat.dernier || date > etat.dernier.date)) etat.dernier = { exercice, date }
    })
  }

  const muscles = [...etats.values()]
  for (const m of muscles) m.travail.sort((a, b) => b.compte - a.compte)

  // Ni au tout début, ni au retour d'une pause : tout serait signalé, ce qui n'aiderait pas.
  const jours = [...dates.values()].map(ancien)
  const pertinent = jours.some((j) => j < JOURS) && jours.some((j) => j > JOURS)
  const oublies = pertinent
    ? muscles
        .filter((m) => m.series < OBJECTIF_SERIES && (!m.dernier || ancien(m.dernier.date) > JOURS))
        .sort((a, b) => a.series - b.series || (a.dernier?.date ?? '').localeCompare(b.dernier?.date ?? ''))
    : []
  return { muscles, aPreciser, oublies }
}

/** Où ce muscle est prévu dans le programme, comme muscle principal. */
export function prevuPour(muscle: Muscle, modeles: ModeleSeance[], exercices: Exercice[]) {
  const concernes = new Map(exercices.filter((e) => compte(e) && musclesDe(e)[0] === muscle).map((e) => [e.id, e]))
  return modeles.flatMap((modele) =>
    modele.exercices.flatMap(({ exerciceId, series }) => {
      const exercice = concernes.get(exerciceId)
      return exercice ? [{ modele, exercice, series }] : []
    }),
  )
}
