import type { DateJour, Exercice, Serie } from '../modele/types'
import { ecartEnJours } from './dates'

const nombre = (max: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: max })
const UNE_DECIMALE = nombre(1)
const DEUX_DECIMALES = nombre(2)

/** Charge saisie : garde les disques de 1,25 kg. Exemple : 61,25 kg. */
export const formaterCharge = (kg: number): string => `${DEUX_DECIMALES.format(kg)} kg`

/** Résultat d'un calcul : une décimale suffit. Exemple : 101,3 kg. */
export const formaterEstimation = (kg: number): string => `${UNE_DECIMALE.format(kg)} kg`

/** Nombre seul, pour un champ de saisie. Exemple : 22,5. */
export const formaterNombre = (valeur: number): string => DEUX_DECIMALES.format(valeur)

/** « 24/03 », ou « 24/03/25 » si l'année n'est pas l'année en cours. */
export function formaterDate(date: DateJour, aujourdhui: DateJour): string {
  const [a, m, j] = date.split('-')
  return a === aujourdhui.slice(0, 4) ? `${j}/${m}` : `${j}/${m}/${a!.slice(2)}`
}

/** « hier », « il y a 6 jours », puis « le 24/03 » au-delà de deux semaines. */
export function formaterAnciennete(date: DateJour, aujourdhui: DateJour): string {
  const jours = ecartEnJours(date, aujourdhui)
  if (jours === 0) return "aujourd'hui"
  if (jours === 1) return 'hier'
  return jours > 1 && jours <= 14 ? `il y a ${jours} jours` : `le ${formaterDate(date, aujourdhui)}`
}

/** Comme `formaterAnciennete`, puis en semaines, en mois et en années : « il y a 16 mois ». */
export function formaterDelai(date: DateJour, aujourdhui: DateJour): string {
  const jours = ecartEnJours(date, aujourdhui)
  if (jours <= 14) return formaterAnciennete(date, aujourdhui)
  if (jours < 60) return `il y a ${Math.floor(jours / 7)} semaines`
  const mois = Math.floor(jours / 30.44)
  return mois < 24 ? `il y a ${mois} mois` : `il y a ${Math.floor(mois / 12)} ans`
}

const enFrancais = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' })
  return (date: DateJour) => format.format(new Date(date))
}

/** « mardi 6 ». */
export const formaterJour = enFrancais({ weekday: 'long', day: 'numeric' })
/** « janvier 2026 ». */
export const formaterMois = enFrancais({ month: 'long', year: 'numeric' })
/** « mardi 6 janvier 2026 ». */
export const formaterDateLongue = enFrancais({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

const enToutesLettres = enFrancais({ weekday: 'long', day: 'numeric', month: 'long' })
/** « mardi 6 janvier », avec l'année si ce n'est pas l'année en cours. */
export const formaterDateCourante = (date: DateJour, aujourdhui: DateJour): string =>
  date.slice(0, 4) === aujourdhui.slice(0, 4) ? enToutesLettres(date) : formaterDateLongue(date)

/** « mar. ». */
export const formaterJourCourt = enFrancais({ weekday: 'short' })

function texteCharge(exercice: Exercice, charge: number | undefined): string | null {
  switch (exercice.typeCharge) {
    case 'sans-charge':
      return null
    case 'poids-du-corps':
      return charge ? `+${formaterCharge(charge)}` : null
    case 'assiste':
      return `aide ${formaterCharge(charge ?? 0)}`
    default:
      return charge === undefined ? null : formaterCharge(charge)
  }
}

/** Résumé de séries. Exemples : « 22 kg x 8, 7, 7 », « 80 kg x 8 · 100 kg x 6 », « 20, 25 s ». */
export function resumerSeries(
  exercice: Exercice,
  series: Pick<Serie, 'charge' | 'reps' | 'secondes' | 'cote'>[],
): string {
  const groupes: { charge: string | null; quantites: string[] }[] = []
  for (const serie of series) {
    const charge = texteCharge(exercice, serie.charge)
    const cote = serie.cote === 'gauche' ? ' G' : serie.cote === 'droite' ? ' D' : ''
    const quantite = `${serie.reps ?? serie.secondes ?? '?'}${cote}`
    const dernier = groupes.at(-1)
    if (dernier && dernier.charge === charge) dernier.quantites.push(quantite)
    else groupes.push({ charge, quantites: [quantite] })
  }
  return groupes
    .map(({ charge, quantites }) => {
      const liste = quantites.join(', ')
      if (exercice.mesure === 'secondes') return charge ? `${charge} x ${liste} s` : `${liste} s`
      return charge ? `${charge} x ${liste}` : `${liste} reps`
    })
    .join(' · ')
}
