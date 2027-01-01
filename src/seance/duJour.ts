/** Quelle séance proposer, et à quoi ressemble la semaine. Fonctions pures. */
import { avancerDeJours, ecartEnJours, lundiDe } from '../calculs/dates'
import { formaterAnciennete, formaterJour } from '../calculs/format'
import { simplifier } from '../calculs/texte'
import { avecMajuscule } from '../modele/groupes'
import { JOURS, type DateJour, type Jour, type ModeleSeance, type Seance } from '../modele/types'

type AvecJour = Pick<ModeleSeance, 'nom' | 'jour'>

const premierMot = (texte: string) => simplifier(texte).match(/^[a-z]+/)?.[0]
const jourDeLaDate = (date: DateJour) => premierMot(formaterJour(date)) as Jour

/** Jour choisi pour cette séance, sinon celui par lequel commence son nom (« Lundi dos »). */
export const jourDe = ({ nom, jour }: AvecJour): Jour | undefined =>
  jour === undefined ? JOURS.find((j) => j === premierMot(nom)) : (jour ?? undefined)

/** Vrai si au moins une séance a un jour : les autres jours sont alors des jours de repos. */
export const semaineOrganisee = (modeles: AvecJour[]): boolean => modeles.some((m) => jourDe(m) !== undefined)

/** Les séances prévues ce jour de la semaine. */
export const seancesDuJour = <T extends AvecJour>(modeles: T[], date: DateJour): T[] =>
  modeles.filter((m) => jourDe(m) === jourDeLaDate(date))

/** Dernière fois que cette séance a été faite. Une ancienne séance sans modèle est reconnue à son nom. */
export function derniereFois(modele: ModeleSeance, seances: Seance[]): DateJour | undefined {
  return seances
    .filter((s) => s.terminee && (s.modeleId ? s.modeleId === modele.id : s.nom === modele.nom))
    .map((s) => s.date)
    .sort()
    .at(-1)
}

/** Jours d'ici la prochaine date prévue : 0 pour aujourd'hui. Null sans jour choisi. */
function dansCombien(modele: ModeleSeance, aujourdhui: DateJour): number | null {
  const jour = jourDe(modele)
  return jour === undefined ? null : (JOURS.indexOf(jour) - JOURS.indexOf(jourDeLaDate(aujourdhui)) + 7) % 7
}

export interface SeanceAuChoix {
  modele: ModeleSeance
  /** Jours d'ici sa prochaine date. Null sans jour choisi. */
  dans: number | null
  /** « Jeudi · faite il y a 6 jours ». */
  detail: string
}

/**
 * Toutes les séances, la plus proche d'abord. Le même jour : celle qui n'a pas été faite depuis le plus longtemps,
 * ce qui fait alterner une séance A et une séance B. `faite` : celles du jour passent à la semaine prochaine.
 */
export function seancesAuChoix(
  modeles: ModeleSeance[],
  seances: Seance[],
  aujourdhui: DateJour,
  faite = false,
): SeanceAuChoix[] {
  return modeles
    .map((modele) => {
      const derniere = derniereFois(modele, seances)
      const ecart = dansCombien(modele, aujourdhui)
      const jour = jourDe(modele)
      const quand = derniere ? `faite ${formaterAnciennete(derniere, aujourdhui)}` : 'pas encore faite'
      return {
        modele,
        dans: ecart === 0 && faite ? 7 : ecart,
        detail: avecMajuscule(jour ? `${jour} · ${quand}` : quand),
        derniere: derniere ?? '',
      }
    })
    .sort(
      (a, b) =>
        (a.dans ?? 8) - (b.dans ?? 8) ||
        // Sans jour, l'ordre des noms : une liste qui bouge à chaque séance se lit mal.
        (a.dans === null ? 0 : a.derniere.localeCompare(b.derniere)) ||
        a.modele.nom.localeCompare(b.modele.nom, 'fr'),
    )
    .map(({ modele, dans, detail }) => ({ modele, dans, detail }))
}

/** « Demain », « Dimanche, dans 3 jours ». */
export function texteProchaine(dans: number, aujourdhui: DateJour): string {
  if (dans === 1) return 'Demain'
  return `${avecMajuscule(jourDeLaDate(avancerDeJours(aujourdhui, dans)))}, dans ${dans} jours`
}

export interface JourDeSemaine {
  date: DateJour
  etat: 'fait' | 'prevu' | null
  aujourdhui: boolean
}

/** Du lundi au dimanche. Un jour prévu puis sauté redevient neutre : il n'y a rien à se reprocher. */
export function semaineEnCours(modeles: AvecJour[], seances: Seance[], aujourdhui: DateJour): JourDeSemaine[] {
  const faits = new Set(seances.filter((s) => s.terminee).map((s) => s.date))
  return JOURS.map((_, i) => {
    const date = avancerDeJours(lundiDe(aujourdhui), i)
    const aVenir = ecartEnJours(aujourdhui, date) >= 0 && seancesDuJour(modeles, date).length > 0
    return { date, etat: faits.has(date) ? 'fait' : aVenir ? 'prevu' : null, aujourdhui: date === aujourdhui }
  })
}
