import type { DateJour, Exercice, ExercicePrevu, Reference, Seance, Serie } from '../modele/types'
import { formaterCharge, formaterEstimation } from './format'
import type { Evolution, Indicateur, Point } from './progression'
import { meilleureSerie, recordsParReps } from './records'

const nombre = (options: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, ...options })
const SIMPLE = nombre({})
const SIGNE = nombre({ signDisplay: 'exceptZero' })
const SIGNE_2 = nombre({ signDisplay: 'exceptZero', maximumFractionDigits: 2 })

const enKg = (indicateur: Indicateur) => indicateur === 'estimation' || indicateur === 'meilleure-charge'

/** « kg », « reps » ou « s », selon ce que montre la courbe. */
export function uniteDe(exercice: Exercice, indicateur: Indicateur): string {
  if (enKg(indicateur)) return 'kg'
  return exercice.mesure === 'secondes' ? 's' : 'reps'
}

/** Nom court, pour un bouton. */
export function nomIndicateur(exercice: Exercice, indicateur: Indicateur): string {
  const secondes = exercice.mesure === 'secondes'
  switch (indicateur) {
    case 'estimation':
      return '1RM estimé'
    case 'meilleure-charge':
      return exercice.typeCharge === 'assiste' ? 'Aide' : exercice.typeCharge === 'poids-du-corps' ? 'Lest' : 'Charge'
    case 'meilleure-serie':
      return secondes ? 'Durée' : 'Reps'
    case 'total':
      return 'Total'
  }
}

/** Titre complet de la courbe. */
export function titreCourbe(exercice: Exercice, indicateur: Indicateur): string {
  const secondes = exercice.mesure === 'secondes'
  switch (indicateur) {
    case 'estimation':
      return 'Meilleur 1RM estimé par séance, en kg'
    case 'meilleure-charge':
      if (exercice.typeCharge === 'assiste') return "Plus petite aide par séance, en kg (plus bas = mieux)"
      return `${exercice.typeCharge === 'poids-du-corps' ? 'Lest le plus lourd' : 'Charge la plus lourde'} par séance, en kg`
    case 'meilleure-serie':
      return secondes ? 'Plus longue série par séance, en secondes' : 'Meilleure série par séance, en reps'
    case 'total':
      return secondes ? 'Durée totale par séance, en secondes' : 'Total de reps par séance'
  }
}

/** Charge seule, avec les mots qui lèvent le doute : « 10 kg d'aide », « +10 kg », « sans lest ». */
export function texteChargeSeule(exercice: Exercice, charge: number): string {
  if (exercice.typeCharge === 'assiste') return charge === 0 ? 'sans aide' : `${formaterCharge(charge)} d'aide`
  if (exercice.typeCharge === 'poids-du-corps') return charge === 0 ? 'sans lest' : `+${formaterCharge(charge)}`
  return formaterCharge(charge)
}

/** Ancien record sans date : « 60 kg x 8 », « 3 x 5 à 60 kg », « 10 reps ». */
export function texteReference(exercice: Exercice, { series, charge, reps }: Reference): string {
  const poids = charge ? texteChargeSeule(exercice, charge) : null
  if (series) return `${series} x ${reps}${poids ? ` à ${poids}` : ' reps'}`
  return poids ? `${poids} x ${reps}` : `${reps} reps`
}

/** Exemple : « 3 x 3 à 5 reps par côté · RIR 2 ». */
export function texteCible(
  exercice: Exercice,
  { series, cibleMin, cibleMax, effort }: Pick<ExercicePrevu, 'series' | 'cibleMin' | 'cibleMax' | 'effort'>,
): string {
  const quantite = cibleMin === cibleMax ? `${cibleMin}` : `${cibleMin} à ${cibleMax}`
  const cible = `${series} x ${quantite} ${exercice.mesure === 'reps' ? 'reps' : 's'}${exercice.parCote ? ' par côté' : ''}`
  return effort ? `${cible} · ${effort}` : cible
}

function texteQuantite(exercice: Exercice, valeur: number): string {
  if (exercice.mesure === 'secondes') return `${SIMPLE.format(valeur)} s`
  return `${SIMPLE.format(valeur)} rep${valeur >= 2 ? 's' : ''}`
}

/** Valeur d'un point. Exemples : « 70 kg », « 101,3 kg, soit +31,3 kg de lest », « 24 reps ». */
export function texteValeur(exercice: Exercice, indicateur: Indicateur, point: Point): string {
  if (indicateur === 'meilleure-charge') return texteChargeSeule(exercice, point.valeur)
  if (indicateur !== 'estimation') return texteQuantite(exercice, point.valeur)
  return formaterEstimation(point.valeur) + (point.lest ? `, soit ${texteLest(point.lest)}` : '')
}

/** Lest équivalent d'un 1RM estimé au poids du corps. Exemple : « +31,3 kg de lest ». */
export const texteLest = (kg: number): string => `+${formaterEstimation(kg)} de lest`

/** Écart seul. Exemples : « +10 kg », « -2,5 kg », « +3 reps ». */
export function texteEcart(exercice: Exercice, indicateur: Indicateur, { ecart }: Pick<Evolution, 'ecart'>): string {
  const texte = (indicateur === 'meilleure-charge' ? SIGNE_2 : SIGNE).format(ecart)
  const unite = uniteDe(exercice, indicateur)
  return `${texte} ${unite === 'reps' && Math.abs(ecart) < 2 ? 'rep' : unite}`
}

/** Exemple : « +20 % ». Vide si la valeur de départ était 0. */
export const textePourcent = ({ pourcent }: Evolution): string =>
  pourcent === null ? '' : `${SIGNE.format(pourcent)}\u00a0%`

export interface LigneTableau {
  nom: string
  valeur: string
  date: DateJour
}

/** Tableau des records, prêt à afficher. Sans charge ou sans lest, seul le record de reps ou de durée a un sens. */
export function tableauRecords(exercice: Exercice, seances: Seance[], series: Serie[]): LigneTableau[] {
  const lignes: LigneTableau[] = recordsParReps(exercice, seances, series).map(({ palier, charge, record }) => ({
    nom: `${palier} rep${palier > 1 ? 's' : ''} ou plus`,
    valeur: texteChargeSeule(exercice, charge),
    date: record.date,
  }))
  const auPoidsDuCorps = exercice.typeCharge === 'poids-du-corps'
  const sansLest = auPoidsDuCorps && !series.some((s) => s.exerciceId === exercice.id && !s.echauffement && s.charge)
  if (lignes.length > 0 && !auPoidsDuCorps) return lignes

  const meilleure = meilleureSerie(exercice, seances, series)
  if (!meilleure) return []
  const { serie, date } = meilleure
  const avecCharge = serie.charge && exercice.typeCharge !== 'sans-charge'
  const plusLongue: LigneTableau = {
    nom: exercice.mesure === 'secondes' ? 'La plus longue série' : 'Le plus de reps',
    valeur:
      texteQuantite(exercice, serie.reps ?? serie.secondes ?? 0) +
      (avecCharge ? ` (${texteChargeSeule(exercice, serie.charge!)})` : ''),
    date,
  }
  return sansLest ? [plusLongue] : [plusLongue, ...lignes]
}
