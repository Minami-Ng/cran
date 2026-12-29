import type { DateJour, Exercice, Serie } from '../modele/types'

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
export function resumerSeries(exercice: Exercice, series: Serie[]): string {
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
