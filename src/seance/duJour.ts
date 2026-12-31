import { formaterJour } from '../calculs/format'
import { simplifier } from '../calculs/texte'
import type { DateJour } from '../modele/types'

const premierMot = (texte: string) => simplifier(texte).match(/^[a-z]+/)?.[0]

/** Les séances dont le nom commence par le jour donné. Exemple : « Lundi dos », un lundi. */
export const seancesDuJour = <T extends { nom: string }>(seances: T[], date: DateJour): T[] =>
  seances.filter((s) => premierMot(s.nom) === premierMot(formaterJour(date)))
