import { dateDuJour } from '../calculs/dates'
import type { Pesee } from '../modele/types'
import { problemeDate } from '../modele/validation'
import type { BaseCran } from './base'

/** Enregistre une pesée. Une seule par jour : la nouvelle remplace celle du même jour. */
export async function enregistrerPesee(base: BaseCran, { date, valeur }: Pesee): Promise<void> {
  const probleme = problemeDate(date, dateDuJour())
  if (probleme) throw new Error(probleme)
  if (!(valeur >= 20 && valeur <= 300)) throw new Error('Indique un poids entre 20 et 300 kg.')
  await base.pesees.put({ date, valeur })
}
