import { simplifier } from '../calculs/texte'
import type { Exercice } from '../modele/types'
import { dansFamille } from '../modele/groupes'

/** Exercices contenant tous les mots cherchés, dans n'importe quel ordre, triés par nom. */
export function chercher(exercices: Exercice[], recherche: string, famille: string | null = null): Exercice[] {
  const mots = simplifier(recherche).split(' ')
  return exercices
    .filter((e) => famille === null || dansFamille(e.groupe, famille))
    .filter((e) => {
      const texte = simplifier([e.nom, ...e.alias].join(' '))
      return mots.every((mot) => texte.includes(mot))
    })
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
}
