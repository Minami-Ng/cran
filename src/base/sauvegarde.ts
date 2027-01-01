import { NOM } from '../marque'
import { TYPES_CHARGE } from '../modele/typesCharge'
import { JOURS, type Exercice, type ModeleSeance, type Pesee, type Reference, type Seance, type Serie } from '../modele/types'
import { problemeSerie } from '../modele/validation'
import type { BaseCran } from './base'

const FORMAT = 1

/** Contenu d'un fichier de sauvegarde. Un programme est une sauvegarde sans séances. */
export interface Contenu {
  exercices: Exercice[]
  modeles: ModeleSeance[]
  seances: Seance[]
  series: Serie[]
  pesees: Pesee[]
  references: Reference[]
}

const TABLES = ['exercices', 'modeles', 'seances', 'series', 'pesees', 'references'] as const
export type NomTable = (typeof TABLES)[number]
export type Bilan = Record<NomTable, number> & { modelesMisAJour?: number }

/** Erreur dont le message est destiné à être lu à l'écran. */
export class ErreurFichier extends Error {}

export async function exporter(base: BaseCran): Promise<string> {
  const contenu = await base.transaction('r', TABLES.map((t) => base[t]), async () =>
    Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, await base[t].toArray()]))),
  )
  return JSON.stringify({ app: 'cran', format: FORMAT, exporteLe: new Date().toISOString(), ...contenu }, null, 2)
}

type Objet = Record<string, unknown>
const estObjet = (v: unknown): v is Objet => typeof v === 'object' && v !== null && !Array.isArray(v)
const estTexte = (v: unknown): v is string => typeof v === 'string' && v !== ''
const estPositif = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
const estDate = (v: unknown): boolean =>
  estTexte(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
const estTexteOuAbsent = (v: unknown): boolean => v === undefined || typeof v === 'string'
const estHeureOuAbsente = (v: unknown): boolean =>
  v === undefined || (estTexte(v) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v))
const estObjectif = (v: unknown): boolean =>
  estObjet(v) &&
  estPositif(v.quantite) &&
  Number.isInteger(v.quantite) &&
  (v.charge === undefined || v.charge === 0 || estPositif(v.charge))
const estPrevu = (v: unknown): boolean =>
  estObjet(v) &&
  estTexte(v.exerciceId) &&
  [v.series, v.cibleMin, v.cibleMax].every((n) => estPositif(n) && Number.isInteger(n)) &&
  (v.chargeDepart === undefined || estPositif(v.chargeDepart)) &&
  [v.effort, v.tempo, v.consigne].every(estTexteOuAbsent)

const CONTROLES: Record<NomTable, (o: Objet) => boolean> = {
  exercices: (o) =>
    estTexte(o.id) &&
    estTexte(o.nom) &&
    Array.isArray(o.alias) &&
    o.alias.every(estTexte) &&
    typeof o.groupe === 'string' &&
    (o.autresGroupes === undefined || (Array.isArray(o.autresGroupes) && o.autresGroupes.every(estTexte))) &&
    estTexte(o.typeCharge) &&
    Object.hasOwn(TYPES_CHARGE, o.typeCharge) &&
    (o.mesure === 'reps' || o.mesure === 'secondes') &&
    typeof o.parCote === 'boolean' &&
    estPositif(o.pas) &&
    (o.objectif === undefined || estObjectif(o.objectif)),
  modeles: (o) =>
    estTexte(o.id) &&
    estTexte(o.nom) &&
    (o.jour === undefined || o.jour === null || (JOURS as readonly unknown[]).includes(o.jour)) &&
    estTexteOuAbsent(o.rappel) &&
    Array.isArray(o.exercices) &&
    o.exercices.every(estPrevu),
  seances: (o) =>
    estTexte(o.id) &&
    estDate(o.date) &&
    estTexte(o.nom) &&
    estTexteOuAbsent(o.rappel) &&
    estTexteOuAbsent(o.note) &&
    estHeureOuAbsente(o.heureDebut) &&
    estHeureOuAbsente(o.heureFin) &&
    typeof o.terminee === 'boolean' &&
    Array.isArray(o.exercices) &&
    o.exercices.every(estPrevu),
  series: (o) =>
    estTexte(o.id) &&
    estTexte(o.seanceId) &&
    estTexte(o.exerciceId) &&
    estPositif(o.ordre) &&
    typeof o.echauffement === 'boolean' &&
    (o.cote === undefined || o.cote === 'gauche' || o.cote === 'droite'),
  pesees: (o) => estDate(o.date) && estPositif(o.valeur),
  references: (o) =>
    estTexte(o.id) &&
    estTexte(o.exerciceId) &&
    estTexte(o.source) &&
    estPositif(o.reps) &&
    [o.charge, o.series].every((n) => n === undefined || estPositif(n)),
}

/** Lit et contrôle un fichier. Lève une ErreurFichier au premier problème. */
export function lireFichier(texte: string): Contenu {
  let brut: unknown
  try {
    brut = JSON.parse(texte)
  } catch {
    throw new ErreurFichier(`Ce fichier n'est pas lisible. Choisis un fichier .json exporté par ${NOM}.`)
  }
  if (!estObjet(brut) || brut.app !== 'cran') throw new ErreurFichier(`Ce fichier ne vient pas de ${NOM}.`)
  if (typeof brut.format !== 'number' || brut.format > FORMAT) {
    throw new ErreurFichier(`Ce fichier vient d'une version plus récente de ${NOM}. Mets l'app à jour.`)
  }

  const contenu: Objet = {}
  for (const table of TABLES) {
    const liste = brut[table] ?? []
    if (!Array.isArray(liste)) throw new ErreurFichier(`Fichier abîmé : la partie « ${table} » est illisible.`)
    const cles = new Set<unknown>()
    liste.forEach((element: unknown, i) => {
      if (!estObjet(element) || !CONTROLES[table](element)) {
        throw new ErreurFichier(`Fichier abîmé : élément ${i + 1} de « ${table} » incorrect.`)
      }
      const cle = table === 'pesees' ? element.date : element.id
      if (cles.has(cle)) throw new ErreurFichier(`Fichier abîmé : doublon dans « ${table} ».`)
      cles.add(cle)
    })
    contenu[table] = liste
  }
  return contenu as unknown as Contenu
}

/** Vérifie que rien ne pointe vers un exercice ou une séance absents. */
function verifierLiens(contenu: Contenu, exercices: Map<string, Exercice>, seances: Set<string>): void {
  const prevus = [...contenu.modeles, ...contenu.seances].flatMap((m) => m.exercices)
  for (const { exerciceId } of [...prevus, ...contenu.series, ...contenu.references]) {
    if (!exercices.has(exerciceId)) throw new ErreurFichier(`Exercice « ${exerciceId} » absent du fichier.`)
  }
  for (const serie of contenu.series) {
    if (!seances.has(serie.seanceId)) throw new ErreurFichier('Une série du fichier ne correspond à aucune séance.')
    const probleme = problemeSerie(exercices.get(serie.exerciceId)!, serie)
    if (probleme) throw new ErreurFichier(`Série incorrecte dans le fichier. ${probleme}`)
  }
}

/**
 * Ajoute ce qui manque, sans rien effacer ni toucher à ce qui a été noté ou modifié dans l'app.
 * Seule mise à jour possible : un fichier de programme (sans séances) remplace les modèles
 * de même identifiant qui n'ont jamais été modifiés dans l'app. Renvoie ce qui a changé.
 */
export async function ajouterContenu(base: BaseCran, contenu: Contenu): Promise<Bilan> {
  return base.transaction('rw', TABLES.map((t) => base[t]), async () => {
    const [exercices, seances] = await Promise.all([base.exercices.toArray(), base.seances.toArray()])
    verifierLiens(
      contenu,
      new Map([...contenu.exercices, ...exercices].map((e) => [e.id, e])),
      new Set([...seances, ...contenu.seances].map((s) => s.id)),
    )
    const bilan = {} as Bilan
    for (const table of TABLES) {
      const connus = new Set<unknown>(await base[table].toCollection().primaryKeys())
      const nouveaux = contenu[table].filter((e) => !connus.has('id' in e ? e.id : e.date))
      // Parmi des séances existantes, une séance ajoutée est du passé : elle ne doit pas s'ouvrir
      // comme séance en cours. Dans une app vide, tout revient tel quel, séance en cours comprise.
      const aEcrire =
        table === 'seances' && seances.length > 0
          ? nouveaux.map((s) => ({ ...s, terminee: true }))
          : nouveaux
      await base.table(table).bulkAdd(aEcrire)
      bilan[table] = nouveaux.length
    }
    if (contenu.seances.length === 0) bilan.modelesMisAJour = await mettreAJourModeles(base, contenu.modeles)
    return bilan
  })
}

async function mettreAJourModeles(base: BaseCran, modeles: ModeleSeance[]): Promise<number> {
  const actuels = new Map((await base.modeles.toArray()).map((m) => [m.id, m]))
  const changes = modeles.filter((m) => {
    const actuel = actuels.get(m.id)!
    return actuel.modifieLe === undefined && JSON.stringify(actuel) !== JSON.stringify(m)
  })
  await base.modeles.bulkPut(changes)
  return changes.length
}

/** Remplace toutes les données par celles du fichier. En cas d'erreur, rien n'est effacé. */
export async function remplacerTout(base: BaseCran, contenu: Contenu): Promise<Bilan> {
  return base.transaction('rw', TABLES.map((t) => base[t]), async () => {
    verifierLiens(
      contenu,
      new Map(contenu.exercices.map((e) => [e.id, e])),
      new Set(contenu.seances.map((s) => s.id)),
    )
    const bilan = {} as Bilan
    for (const table of TABLES) {
      await base[table].clear()
      await base.table(table).bulkAdd(contenu[table])
      bilan[table] = contenu[table].length
    }
    return bilan
  })
}
