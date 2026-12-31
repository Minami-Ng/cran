import type { ExerciceDeSeance, ExercicePrevu } from '../modele/types'
import { aRefaire } from './deroulement'

const memes = (a: ExercicePrevu[], b: ExercicePrevu[]): boolean =>
  a.length === b.length &&
  a.every((e, i) => {
    const autre = b[i]!
    return (
      e.exerciceId === autre.exerciceId &&
      e.series === autre.series &&
      Boolean(e.enchaineAvecSuivant) === Boolean(autre.enchaineAvecSuivant)
    )
  })

/**
 * La liste à garder pour les prochaines fois, d'après ce qui a été changé pendant la séance : exercices, ordre,
 * supersets et nombre de séries. Null si rien n'a changé. Passer un exercice ne vaut que pour le jour même.
 */
export function aGarder(modele: ExercicePrevu[], seance: ExerciceDeSeance[]): ExercicePrevu[] | null {
  const connus = new Map(modele.map((e) => [e.exerciceId, e]))
  const liste = aRefaire(seance).map(({ passe: _passe, serieAjoutee, ...prevu }) => ({
    ...prevu,
    // Le modèle garde ses consignes, même modifiées depuis le début de la séance.
    ...connus.get(prevu.exerciceId),
    series: prevu.series - (serieAjoutee ? 1 : 0),
    enchaineAvecSuivant: prevu.enchaineAvecSuivant,
  }))
  return liste.length === 0 || memes(modele, liste) ? null : liste
}
