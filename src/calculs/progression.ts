import type { DateJour, Exercice, Pesee, Seance, Serie } from '../modele/types'
import { reculerDeMois } from './dates'
import { REPS_MAX, estimerSerie } from './estimation'

/** Ce qu'une courbe peut montrer. « meilleure-serie » = le plus de reps, ou la plus longue durée. */
export type Indicateur = 'estimation' | 'meilleure-charge' | 'meilleure-serie' | 'total'

/**
 * Indicateurs utiles pour un exercice, du plus parlant au moins parlant.
 * Au poids du corps, tant qu'aucun lest n'est noté dans `series`, ce sont les reps qui montrent les progrès.
 */
export function indicateursPour(exercice: Exercice, series: Serie[] = []): Indicateur[] {
  if (exercice.typeCharge === 'sans-charge') return ['meilleure-serie', 'total']
  if (exercice.mesure === 'secondes') return ['meilleure-charge', 'meilleure-serie', 'total']
  if (exercice.typeCharge === 'assiste') return ['meilleure-charge', 'total']
  if (exercice.typeCharge === 'poids-du-corps') {
    const avecLest = series.some((s) => s.exerciceId === exercice.id && s.charge)
    return avecLest
      ? ['estimation', 'meilleure-charge', 'meilleure-serie', 'total']
      : ['meilleure-serie', 'total', 'estimation']
  }
  return ['estimation', 'meilleure-charge', 'total']
}

/** Pour un exercice assisté, la charge est une aide : moins il y en a, mieux c'est. */
export function plusBasEstMieux(exercice: Exercice, indicateur: Indicateur): boolean {
  return exercice.typeCharge === 'assiste' && indicateur === 'meilleure-charge'
}

/** Charge à comparer d'une série à l'autre. Au poids du corps, rien de noté = 0 kg de lest. */
export function chargeComparable(exercice: Exercice, serie: Serie): number | null {
  if (exercice.typeCharge === 'sans-charge') return null
  return serie.charge ?? (exercice.typeCharge === 'poids-du-corps' ? 0 : null)
}

const quantite = (serie: Serie): number => serie.reps ?? serie.secondes ?? 0

export interface Point {
  seanceId: string
  date: DateJour
  valeur: number
  /** 1RM estimé au poids du corps seulement : la part de lest dans la valeur. */
  lest?: number
  /** Vrai si le calcul repose sur un poids du corps trop éloigné dans le temps. */
  approximatif: boolean
}

/** Un point par séance, du plus ancien au plus récent. Les échauffements sont exclus. */
export function pointsParSeance(
  exercice: Exercice,
  indicateur: Indicateur,
  seances: Seance[],
  series: Serie[],
  pesees: Pesee[],
): Point[] {
  const parSeance = new Map<string, Serie[]>()
  for (const serie of series) {
    if (serie.exerciceId !== exercice.id || serie.echauffement) continue
    parSeance.set(serie.seanceId, [...(parSeance.get(serie.seanceId) ?? []), serie])
  }

  const points: Point[] = []
  for (const { id, date } of seances) {
    const resultat = valeurSeance(exercice, indicateur, parSeance.get(id) ?? [], date, pesees)
    if (resultat) points.push({ seanceId: id, date, ...resultat })
  }
  return points.sort((a, b) => a.date.localeCompare(b.date))
}

function valeurSeance(
  exercice: Exercice,
  indicateur: Indicateur,
  series: Serie[],
  date: DateJour,
  pesees: Pesee[],
): Pick<Point, 'valeur' | 'lest' | 'approximatif'> | null {
  if (series.length === 0) return null

  switch (indicateur) {
    case 'estimation': {
      const estimations = series
        .map((s) => estimerSerie(exercice, s, date, pesees))
        .filter((e) => e !== null)
      if (estimations.length === 0) return null
      const meilleure = estimations.reduce((a, b) => (b.total > a.total ? b : a))
      // Une série de 12 reps n'est pas estimée, mais elle vaut au moins une série de 10. Si cela dépasse
      // déjà le résultat, mieux vaut aucun point qu'un point trop bas : il montrerait une fausse baisse.
      const depasse = series.some((s) => {
        if (s.reps === undefined || s.reps <= REPS_MAX) return false
        const auMoins = estimerSerie(exercice, { ...s, reps: REPS_MAX }, date, pesees)
        return auMoins !== null && auMoins.total > meilleure.total
      })
      if (depasse) return null
      return { valeur: meilleure.total, lest: meilleure.lest, approximatif: meilleure.poidsApproximatif }
    }
    case 'meilleure-charge': {
      const charges = series.map((s) => chargeComparable(exercice, s)).filter((c) => c !== null)
      if (charges.length === 0) return null
      const choisir = plusBasEstMieux(exercice, indicateur) ? Math.min : Math.max
      return { valeur: choisir(...charges), approximatif: false }
    }
    case 'meilleure-serie':
      return { valeur: Math.max(...series.map(quantite)), approximatif: false }
    case 'total': {
      // Une série notée sans côté compte pour les deux. Notée d'un seul côté, elle compte pour moitié :
      // séparer gauche et droite ne double donc pas le total.
      const total = series.reduce((somme, s) => somme + quantite(s) * (s.cote ? 0.5 : 1), 0)
      return { valeur: total, approximatif: false }
    }
  }
}

/** Meilleur point de tous. À égalité, le plus ancien : c'est la date où il a été atteint. */
export function meilleurPoint(points: Point[], plusBas = false): Point | null {
  if (points.length === 0) return null
  return points.reduce((a, b) => ((plusBas ? b.valeur < a.valeur : b.valeur > a.valeur) ? b : a))
}

export interface Evolution {
  de: Point
  a: Point
  ecart: number
  /** Null si la valeur de départ est 0 : un pourcentage n'aurait pas de sens. */
  pourcent: number | null
  sens: 'mieux' | 'stable' | 'moins-bien'
}

function comparer(de: Point, a: Point, plusBas: boolean): Evolution {
  const ecart = a.valeur - de.valeur
  const sens = ecart === 0 ? 'stable' : ecart > 0 !== plusBas ? 'mieux' : 'moins-bien'
  return { de, a, ecart, pourcent: de.valeur === 0 ? null : (ecart / de.valeur) * 100, sens }
}

/**
 * Compare la dernière séance à la première séance des 3 derniers mois.
 * Null s'il y a moins de deux séances sur cette période.
 */
export function evolution3Mois(
  points: Point[],
  aujourdhui: DateJour,
  plusBas = false,
): Evolution | null {
  const debut = reculerDeMois(aujourdhui, 3)
  const recents = points.filter((p) => p.date >= debut && p.date <= aujourdhui)
  const de = recents[0]
  const a = recents.at(-1)
  return de && a && de !== a ? comparer(de, a, plusBas) : null
}

/** Compare la dernière séance à celle d'avant, même lointaine : utile après une pause. */
export function evolutionDepuisAvant(points: Point[], plusBas = false): Evolution | null {
  const [avant, derniere] = points.slice(-2)
  return avant && derniere ? comparer(avant, derniere, plusBas) : null
}
