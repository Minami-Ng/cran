import { parDate } from '../calculs/dates'
import { estimerSerie, peseeLaPlusProche } from '../calculs/estimation'
import { dureeEnMinutes } from '../calculs/heures'
import type { Exercice, Pesee, Seance, Serie } from '../modele/types'
import { TYPES_CHARGE } from '../modele/typesCharge'
import { parRang } from '../seance/deroulement'
import type { BaseCran } from './base'

const COLONNES = [
  'date',
  'seance',
  'ordre',
  'exercice',
  'groupe',
  'type_charge',
  'serie',
  'echauffement',
  'cote',
  'charge_kg',
  'reps',
  'secondes',
  'poids_du_corps_kg',
  '1rm_estime_kg',
  'note_serie',
  'note_seance',
  'seance_id',
  'heure_debut',
  'heure_fin',
  'duree_min',
] as const

type Valeur = string | number | undefined

/** Nombre à la française (virgule), texte entre guillemets seulement si c'est nécessaire. */
function cellule(valeur: Valeur): string {
  if (valeur === undefined) return ''
  if (typeof valeur === 'number') return String(Math.round(valeur * 100) / 100).replace('.', ',')
  return /[";\r\n]/.test(valeur) ? `"${valeur.replaceAll('"', '""')}"` : valeur
}

interface Donnees {
  exercices: Exercice[]
  seances: Seance[]
  series: Serie[]
  pesees: Pesee[]
}

/**
 * Tableau avec une ligne par série, de la plus ancienne à la plus récente. Point-virgule et virgule décimale :
 * c'est ce qu'attendent Excel et Power BI en français.
 */
export function versCsv({ exercices, seances, series, pesees }: Donnees): string {
  const parId = new Map(exercices.map((e) => [e.id, e]))
  const parSeance = Map.groupBy(series, (s) => s.seanceId)
  const lignes: string[] = [COLONNES.join(';')]

  for (const seance of seances.toSorted(parDate)) {
    const siennes = (parSeance.get(seance.id) ?? []).toSorted((a, b) => a.ordre - b.ordre)
    const rangs = new Map(
      [...Map.groupBy(siennes, (s) => s.exerciceId).values()].flatMap((groupe) =>
        parRang(groupe).flatMap((rang, i) => rang.map((s) => [s.id, i + 1] as const)),
      ),
    )
    for (const serie of siennes) {
      const exercice = parId.get(serie.exerciceId)!
      const auPoidsDuCorps = exercice.typeCharge === 'poids-du-corps'
      const ligne: Record<(typeof COLONNES)[number], Valeur> = {
        date: seance.date,
        seance: seance.nom,
        ordre: serie.ordre,
        exercice: exercice.nom,
        groupe: exercice.groupe,
        type_charge: TYPES_CHARGE[exercice.typeCharge].nom,
        serie: rangs.get(serie.id),
        echauffement: serie.echauffement ? 'oui' : 'non',
        cote: serie.cote,
        charge_kg: serie.charge,
        reps: serie.reps,
        secondes: serie.secondes,
        poids_du_corps_kg: auPoidsDuCorps ? peseeLaPlusProche(pesees, seance.date)?.valeur : undefined,
        '1rm_estime_kg': estimerSerie(exercice, serie, seance.date, pesees)?.total,
        note_serie: serie.note,
        note_seance: seance.note,
        seance_id: seance.id,
        heure_debut: seance.heureDebut,
        heure_fin: seance.heureFin,
        duree_min: dureeEnMinutes(seance) ?? undefined,
      }
      lignes.push(COLONNES.map((c) => cellule(ligne[c])).join(';'))
    }
  }
  // Le premier caractère, invisible, indique à Excel que les accents sont en UTF-8.
  return `\uFEFF${lignes.join('\r\n')}\r\n`
}

export async function exporterCsv(base: BaseCran): Promise<string> {
  const { exercices, seances, series, pesees } = base
  return base.transaction('r', exercices, seances, series, pesees, async () => {
    const [e, s, r, p] = await Promise.all([exercices.toArray(), seances.toArray(), series.toArray(), pesees.toArray()])
    return versCsv({ exercices: e, seances: s, series: r, pesees: p })
  })
}
