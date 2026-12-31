import Dexie, { type EntityTable } from 'dexie'
import { problemeSerie } from '../modele/validation'
import type { Exercice, ModeleSeance, Pesee, Reference, Seance, Serie } from '../modele/types'

/**
 * Le préfixe « cran- » est obligatoire : une autre app peut partager la même adresse github.io,
 * donc le même espace de stockage.
 */
export const NOM_BASE = 'cran-base'

export class BaseCran extends Dexie {
  exercices!: EntityTable<Exercice, 'id'>
  modeles!: EntityTable<ModeleSeance, 'id'>
  seances!: EntityTable<Seance, 'id'>
  series!: EntityTable<Serie, 'id'>
  pesees!: EntityTable<Pesee, 'date'>
  references!: EntityTable<Reference, 'id'>

  constructor(nom: string = NOM_BASE) {
    super(nom)
    // Seuls les champs qui servent à chercher sont listés ici ; les autres sont enregistrés aussi.
    this.version(1).stores({
      exercices: 'id, nom',
      modeles: 'id, nom',
      seances: 'id, date',
      series: 'id, seanceId, exerciceId',
      pesees: 'date',
      references: 'id, exerciceId',
    })
  }
}

export type NouvelleSerie = Omit<Serie, 'id' | 'ordre'>

/**
 * Enregistre une série et renvoie sa version complète. Quand la fonction rend la main,
 * la série est écrite dans la base : fermer l'app juste après ne la perd pas.
 */
export async function enregistrerSerie(base: BaseCran, nouvelle: NouvelleSerie): Promise<Serie> {
  return base.transaction('rw', base.exercices, base.seances, base.series, async () => {
    const exercice = await base.exercices.get(nouvelle.exerciceId)
    if (!exercice) throw new Error('Exercice introuvable.')
    if (!(await base.seances.get(nouvelle.seanceId))) throw new Error('Séance introuvable.')

    const existantes = await base.series.where('seanceId').equals(nouvelle.seanceId).toArray()
    const ordre = Math.max(0, ...existantes.map((s) => s.ordre)) + 1
    const serie: Serie = { ...nouvelle, id: crypto.randomUUID(), ordre }

    const probleme = problemeSerie(exercice, serie)
    if (probleme) throw new Error(probleme)

    await base.series.add(serie)
    return serie
  })
}

/** Enregistre un tour de superset : toutes ses séries, ou aucune si l'une d'elles pose problème. */
export async function enregistrerSeries(base: BaseCran, nouvelles: NouvelleSerie[]): Promise<Serie[]> {
  return base.transaction('rw', base.exercices, base.seances, base.series, async () => {
    const series: Serie[] = []
    for (const nouvelle of nouvelles) series.push(await enregistrerSerie(base, nouvelle))
    return series
  })
}
