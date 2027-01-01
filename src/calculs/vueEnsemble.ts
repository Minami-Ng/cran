/** Ce que montre l'onglet Progression, tous exercices confondus. Fonctions pures. */
import { NOMS_FAMILLES, familleDe, type Famille } from '../modele/groupes'
import type { DateJour, Exercice, ExercicePrevu, ModeleSeance, Pesee, Seance, Serie } from '../modele/types'
import { mouvementDe } from '../seance/proches'
import { avancerDeJours, lundiDe, reculerDeMois } from './dates'
import { REPS_MAX, estimerSerie, peseeLaPlusProche } from './estimation'
import { chargeComparable, meilleurPoint, plusBasEstMieux, type Evolution, type Point } from './progression'
import { estNouveauRecord } from './records'
import type { Suivi } from './suivi'

/** Ce qui a moins de 3 mois est « en ce moment ». Même période que l'évolution de chaque exercice. */
const debutRecent = (aujourdhui: DateJour) => reculerDeMois(aujourdhui, 3)
export const estRecent = (date: DateJour, aujourdhui: DateJour): boolean => date >= debutRecent(aujourdhui)

// --- Force -----------------------------------------------------------------------------------------------------

/** Un exercice par ligne : jambes, chaîne arrière, tirer, pousser. Mots de `mouvementDe`. */
const MOUVEMENTS_DE_FORCE = [['squat'], ['souleve de terre'], ['rowing', 'traction'], ['developpe']]
/** Une séance légère juste après une lourde ne doit pas ressembler à une perte de force. */
const JOURS_DU_NIVEAU = 28

export interface Repere {
  exercice: Exercice
  /** Meilleur 1RM estimé des 4 semaines qui précèdent la dernière séance, celle-ci comprise. */
  niveau: Point
  /** La série qui le donne. */
  serie: Serie
  /** Niveau actuel par rapport au meilleur de tous, de 0 à 1. Null à la première séance : rien à comparer. */
  part: number | null
  /** Progrès sur 3 mois, le même que dans la liste des exercices. Null s'il n'y en a pas. */
  progres: Evolution | null
  /** 1RM estimé divisé par le poids du corps. Null si cela n'a pas de sens (machine, un haltère), ou sans pesée. */
  foisPoids: number | null
  poidsApproximatif: boolean
}

/** Seules ces charges disent ce que l'on soulève vraiment par rapport à son poids. */
const comparableAuPoids = (e: Exercice) => e.typeCharge === 'barre' || e.typeCharge === 'poids-du-corps'

/** Force actuelle sur les grands mouvements : pour chacun, l'exercice le plus pratiqué en ce moment. */
export function reperesDeForce(suivis: Iterable<Suivi>, pesees: Pesee[], aujourdhui: DateJour): Repere[] {
  const candidats = [...suivis].flatMap((suivi) => {
    const courbe = suivi.courbes.find((c) => c.indicateur === 'estimation')
    if (!courbe?.points.length) return []
    const { points, evolution, sur3Mois } = courbe
    const recents = points.filter((p) => estRecent(p.date, aujourdhui)).length
    return [{ suivi, points, recents, progres: sur3Mois && evolution?.sens === 'mieux' ? evolution : null }]
  })
  const enCeMoment = candidats.filter((c) => c.recents > 0)
  // Après une longue pause, mieux vaut les anciens repères que rien.
  const choix = (enCeMoment.length ? enCeMoment : candidats).sort(
    (a, b) =>
      b.recents - a.recents ||
      Number(comparableAuPoids(b.suivi.exercice)) - Number(comparableAuPoids(a.suivi.exercice)) ||
      b.points.length - a.points.length,
  )
  const parMouvement = MOUVEMENTS_DE_FORCE.flatMap(
    (mots) => choix.find((c) => mots.includes(mouvementDe(c.suivi.exercice) ?? '')) ?? [],
  )
  return (parMouvement.length ? parMouvement : choix.slice(0, 4)).map(({ suivi, points, progres }) => {
    const { exercice, series } = suivi
    const debut = avancerDeJours(points.at(-1)!.date, -JOURS_DU_NIVEAU)
    const niveau = meilleurPoint(points.filter((p) => p.date >= debut))!
    const total = (s: Serie) => estimerSerie(exercice, s, niveau.date, pesees)?.total ?? 0
    const pesee = peseeLaPlusProche(pesees, niveau.date)
    return {
      exercice,
      niveau,
      serie: series.filter((s) => s.seanceId === niveau.seanceId).reduce((a, b) => (total(b) > total(a) ? b : a)),
      part: points.length > 1 ? niveau.valeur / meilleurPoint(points)!.valeur : null,
      progres,
      foisPoids: pesee && comparableAuPoids(exercice) ? niveau.valeur / pesee.valeur : null,
      poidsApproximatif: pesee?.approximatif ?? false,
    }
  })
}

// --- Régularité ------------------------------------------------------------------------------------------------

export interface Semaine {
  lundi: DateJour
  seances: number
}

/**
 * Séances terminées par semaine, jusqu'à la semaine en cours. On part de la première semaine avec une séance :
 * après une longue pause, une rangée de semaines vides n'apprendrait rien. Vide s'il n'y a aucune séance.
 */
export function regularite(seances: Seance[], aujourdhui: DateJour, nombre = 12): Semaine[] {
  const faites = seances.filter((s) => s.terminee && s.date <= aujourdhui)
  const parSemaine = Map.groupBy(faites, (s) => lundiDe(s.date))
  const semaines = Array.from({ length: nombre }, (_, i) => {
    const lundi = avancerDeJours(lundiDe(aujourdhui), (i + 1 - nombre) * 7)
    return { lundi, seances: parSemaine.get(lundi)?.length ?? 0 }
  })
  const debut = semaines.findIndex((s) => s.seances > 0)
  return debut < 0 ? [] : semaines.slice(debut)
}

// --- Équilibre -------------------------------------------------------------------------------------------------

export interface PartDeFamille {
  famille: Famille
  series: number
}

/**
 * Séries faites par famille de muscles sur 4 semaines, d'après le muscle principal. Les familles déjà travaillées
 * ou prévues au programme restent affichées sans série : c'est là que se voit un oubli.
 */
export function equilibre(suivis: Iterable<Suivi>, programme: Exercice[], aujourdhui: DateJour): PartDeFamille[] {
  const debut = avancerDeJours(aujourdhui, -27)
  const totaux = new Map<Famille, number>()
  const ajouter = (e: Exercice, nombre: number) => {
    const famille = familleDe(e.groupe)
    if (famille) totaux.set(famille, (totaux.get(famille) ?? 0) + nombre)
  }
  for (const e of programme) ajouter(e, 0)
  for (const { exercice, seances, series } of suivis) {
    const recentes = new Set(seances.filter((s) => s.date >= debut && s.date <= aujourdhui).map((s) => s.id))
    // Gauche et droite notées séparément : une seule série.
    ajouter(exercice, series.reduce((n, s) => n + (recentes.has(s.seanceId) ? (s.cote ? 0.5 : 1) : 0), 0))
  }
  if (![...totaux.values()].some(Boolean)) return []
  return NOMS_FAMILLES.flatMap((famille) => {
    const nombre = totaux.get(famille)
    return nombre === undefined ? [] : [{ famille, series: Math.ceil(nombre) }]
  })
}

// --- Records ---------------------------------------------------------------------------------------------------

/** Le plus fort d'abord : 1RM estimé, charge, aide la plus petite ou reps, selon l'exercice ; puis le plus de reps. */
function niveauDeSerie({ exercice, indicateur }: Suivi, serie: Serie, date: DateJour, pesees: Pesee[]): [number, number] {
  const quantite = serie.reps ?? serie.secondes ?? 0
  if (indicateur === 'meilleure-serie' || indicateur === 'total') return [quantite, 0]
  const signe = plusBasEstMieux(exercice, 'meilleure-charge') ? -1 : 1
  // Une série de 12 reps vaut au moins 10 reps à la même charge : sans cela, 73 kg x 12 passerait après 64 kg x 9.
  const estimee = estimerSerie(exercice, { ...serie, reps: serie.reps && Math.min(serie.reps, REPS_MAX) }, date, pesees)
  return [estimee?.total ?? signe * (chargeComparable(exercice, serie) ?? 0), quantite]
}

/** La plus forte de ces séries. À égalité, la première faite. */
function laPlusForte(suivi: Suivi, series: Serie[], dates: Map<string, DateJour>, pesees: Pesee[]): Serie {
  const niveau = (s: Serie) => niveauDeSerie(suivi, s, dates.get(s.seanceId)!, pesees)
  return series.reduce((a, b) => {
    const [na, qa] = niveau(a)
    const [nb, qb] = niveau(b)
    return nb > na || (nb === na && qb > qa) ? b : a
  })
}

/** Séances de l'exercice, dans l'ordre, avec leurs séries. */
function rangees({ seances, series }: Suivi): { seance: Seance; siennes: Serie[] }[] {
  const parSeance = Map.groupBy(
    series.toSorted((a, b) => a.ordre - b.ordre),
    (s) => s.seanceId,
  )
  return seances.flatMap((seance) => {
    const siennes = parSeance.get(seance.id)
    return siennes ? [{ seance, siennes }] : []
  })
}

export interface Record {
  suivi: Suivi
  serie: Serie
  date: DateJour
}

/** La meilleure série de chaque exercice. */
export function meilleuresSeries(suivis: Iterable<Suivi>, pesees: Pesee[]): Record[] {
  return [...suivis].map((suivi) => {
    const dates = new Map(suivi.seances.map((s) => [s.id, s.date]))
    const serie = laPlusForte(suivi, rangees(suivi).flatMap((r) => r.siennes), dates, pesees)
    return { suivi, serie, date: dates.get(serie.seanceId)! }
  })
}

export interface RecordBattu extends Record {
  /** Ce que la courbe de l'exercice a gagné sur le meilleur d'avant. Null si elle n'a pas bougé. */
  gain: number | null
}

/** Records battus ces 3 derniers mois, du plus récent au plus ancien : au plus un par exercice et par séance. */
export function recordsBattus(suivis: Iterable<Suivi>, pesees: Pesee[], aujourdhui: DateJour): RecordBattu[] {
  const battus: RecordBattu[] = []
  for (const suivi of suivis) {
    const { exercice, indicateur } = suivi
    const { points } = suivi.courbes.find((c) => c.indicateur === indicateur)!
    const plusBas = plusBasEstMieux(exercice, indicateur)
    const dates = new Map(suivi.seances.map((s) => [s.id, s.date]))
    const avant: Serie[] = []
    for (const { seance, siennes } of rangees(suivi)) {
      const nouvelles = siennes.filter((s) => estNouveauRecord(exercice, s, avant))
      avant.push(...siennes)
      if (nouvelles.length === 0 || !estRecent(seance.date, aujourdhui) || seance.date > aujourdhui) continue
      const rang = points.findIndex((p) => p.seanceId === seance.id)
      const precedent = meilleurPoint(points.slice(0, Math.max(0, rang)), plusBas)
      const ecart = precedent ? points[rang]!.valeur - precedent.valeur : 0
      battus.push({
        suivi,
        serie: laPlusForte(suivi, nouvelles, dates, pesees),
        date: seance.date,
        gain: (plusBas ? ecart < 0 : ecart > 0) ? ecart : null,
      })
    }
  }
  return battus.sort((a, b) => b.date.localeCompare(a.date) || a.serie.ordre - b.serie.ordre)
}

// --- Programme -------------------------------------------------------------------------------------------------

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
