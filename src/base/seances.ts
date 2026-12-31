import { dateDuJour } from '../calculs/dates'
import { heureDe } from '../calculs/heures'
import type { ExerciceDeSeance, Exercice, Seance, Serie } from '../modele/types'
import { problemeDate, problemeSerie } from '../modele/validation'
import type { BaseCran } from './base'

export interface Depart {
  nom: string
  exercices: ExerciceDeSeance[]
  rappel?: string
  modeleId?: string
  /** Ajoute une série aux exercices prévus pour cela. */
  semaineSansMatch?: boolean
}

/** Démarre une séance, sauf s'il y en a déjà une en cours : dans ce cas, c'est elle qui continue. */
export async function demarrerSeance(base: BaseCran, depart: Depart): Promise<void> {
  const { nom, exercices, rappel, modeleId, semaineSansMatch = false } = depart
  await base.transaction('rw', base.seances, async () => {
    if (await seanceEnCours(base)) return
    const maintenant = Date.now()
    await base.seances.add({
      id: crypto.randomUUID(),
      date: dateDuJour(),
      creeLe: maintenant,
      heureDebut: heureDe(maintenant),
      nom,
      rappel,
      modeleId,
      exercices: exercices.map(({ passe: _passe, serieAjoutee, ...prevu }) => {
        const series = prevu.series - (serieAjoutee ? 1 : 0)
        return semaineSansMatch && prevu.serieEnPlus
          ? { ...prevu, series: series + 1, serieAjoutee: true }
          : { ...prevu, series }
      }),
      terminee: false,
    })
  })
}

async function seanceEnCours(base: BaseCran): Promise<Seance | undefined> {
  const ouvertes = await base.seances.filter((s) => !s.terminee).toArray()
  return ouvertes.sort((a, b) => (a.creeLe ?? 0) - (b.creeLe ?? 0)).at(-1)
}

/** Plus d'une heure sans rien noter : la séance était finie, mais on a oublié de la terminer. */
const OUBLI = 3_600_000

/** Heures de début et de fin. Une séance terminée après coup s'arrête à sa dernière série. */
function heuresDe(seance: Seance, series: Serie[]): Pick<Seance, 'heureDebut' | 'heureFin'> {
  const maintenant = Date.now()
  const derniere = Math.max(0, ...series.map((s) => s.faiteLe ?? 0))
  const oubliee = maintenant - derniere > OUBLI
  const heureDebut = seance.heureDebut ?? (seance.creeLe ? heureDe(seance.creeLe) : undefined)
  // Séance commencée avec une ancienne version et terminée un autre jour : l'heure de fin est inconnue.
  if (!derniere && seance.date !== dateDuJour()) return { heureDebut }
  return { heureDebut, heureFin: heureDe(derniere && oubliee ? derniere : maintenant) }
}

/** Termine la séance. Une séance sans aucune série est supprimée. Renvoie le nombre de séries. */
export async function terminerSeance(base: BaseCran, seanceId: string): Promise<number> {
  return base.transaction('rw', base.seances, base.series, async () => {
    const seance = await base.seances.get(seanceId)
    const series = await base.series.where('seanceId').equals(seanceId).toArray()
    if (!seance || series.length === 0) await base.seances.delete(seanceId)
    else await base.seances.update(seanceId, { terminee: true, ...heuresDe(seance, series) })
    return series.length
  })
}

/** Une séance abandonnée, gardée en mémoire le temps de pouvoir changer d'avis. */
export interface SeanceAbandonnee {
  seance: Seance
  series: Serie[]
}

export async function abandonnerSeance(base: BaseCran, seance: Seance): Promise<SeanceAbandonnee> {
  return base.transaction('rw', base.seances, base.series, async () => {
    const series = await base.series.where('seanceId').equals(seance.id).toArray()
    await supprimerSeance(base, seance.id)
    return { seance, series }
  })
}

export async function retablirSeance(base: BaseCran, { seance, series }: SeanceAbandonnee): Promise<void> {
  await base.transaction('rw', base.seances, base.series, async () => {
    await base.seances.put(seance)
    await base.series.bulkPut(series)
  })
}

/** Enregistre une série corrigée, après les mêmes contrôles qu'une nouvelle. */
export async function corrigerSerie(base: BaseCran, serie: Serie): Promise<void> {
  await base.transaction('rw', base.exercices, base.series, async () => {
    const exercice = await base.exercices.get(serie.exerciceId)
    if (!exercice) throw new Error('Exercice introuvable.')
    const probleme = problemeSerie(exercice, serie)
    if (probleme) throw new Error(probleme)
    await base.series.put(serie)
  })
}

/** Change la date, les heures, le nom ou la note d'une séance passée. */
export async function modifierSeance(
  base: BaseCran,
  id: string,
  modif: Partial<Pick<Seance, 'date' | 'heureDebut' | 'heureFin' | 'nom' | 'note'>>,
): Promise<void> {
  const probleme = modif.date === undefined ? null : problemeDate(modif.date, dateDuJour())
  if (probleme) throw new Error(probleme)
  if (modif.nom !== undefined && !modif.nom.trim()) throw new Error('Donne un nom à la séance.')
  await base.seances.update(id, modif)
}

/** Supprime une séance et toutes ses séries. */
export async function supprimerSeance(base: BaseCran, id: string): Promise<void> {
  await base.transaction('rw', base.seances, base.series, async () => {
    await base.series.where('seanceId').equals(id).delete()
    await base.seances.delete(id)
  })
}

export interface EtatSeance {
  seance: Seance
  exercices: Map<string, Exercice>
  seances: Seance[]
  /** Toutes les séries, passées et du jour, des exercices de cette séance. */
  series: Serie[]
}

/** Tout ce qu'il faut pour afficher la séance en cours, lu d'un seul coup. Null s'il n'y en a pas. */
export async function lireEtatSeance(base: BaseCran): Promise<EtatSeance | null> {
  return base.transaction('r', base.seances, base.exercices, base.series, async () => {
    const seance = await seanceEnCours(base)
    if (!seance) return null
    const ids = seance.exercices.map((e) => e.exerciceId)
    const [exercices, seances, series] = await Promise.all([
      base.exercices.toArray(),
      base.seances.toArray(),
      base.series.where('exerciceId').anyOf(ids).toArray(),
    ])
    return { seance, exercices: new Map(exercices.map((e) => [e.id, e])), seances, series }
  })
}
