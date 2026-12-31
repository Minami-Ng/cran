/** Changer les exercices d'une séance déjà faite. Fonctions pures : aucune ne modifie ce qu'elle reçoit. */
import type { Exercice, ExerciceDeSeance, Serie } from '../modele/types'
import { ajouter, blocs, parRang, remplacer } from './deroulement'
import type { Saisie } from './preremplissage'

/** Retire un exercice de la liste d'une séance. */
export function retirer(exercices: ExerciceDeSeance[], exerciceId: string): ExerciceDeSeance[] {
  const retire = exercices.find((e) => e.exerciceId === exerciceId)
  return blocs(exercices)
    .flatMap((bloc) => {
      const reste = bloc.filter((e) => e.exerciceId !== exerciceId)
      // Sans cela, A1 s'enchaînerait avec l'exercice d'après.
      return reste.map((e, i) =>
        i === reste.length - 1 && e.enchaineAvecSuivant ? { ...e, enchaineAvecSuivant: false } : e,
      )
    })
    .map((e) => {
      if (e.remplacePar === exerciceId) {
        // Son remplaçant s'en va : le suivant prend le relais, sinon l'exercice redevient normal.
        return { ...e, passe: retire!.remplacePar !== undefined, remplacePar: retire!.remplacePar }
      }
      // Le remplaçant n'avait que les séries restantes : il retrouve le nombre prévu au départ.
      return retire?.remplacePar === e.exerciceId ? { ...e, series: retire.series } : e
    })
}

/** Un autre exercice avait été fait à la place : il prend le rang et la cible de l'ancien. */
export function substituer(exercices: ExerciceDeSeance[], ancien: Exercice, nouveau: Exercice): ExerciceDeSeance[] {
  // Prévu ce jour-là mais pas fait : il ne doit pas figurer deux fois.
  const liste = retirer(exercices, nouveau.id)
  const index = liste.findIndex((e) => e.exerciceId === ancien.id)
  const prevu = liste[index]
  if (!prevu) return ajouter(liste, Math.max(0, liste.length - 1), nouveau)
  return remplacer(liste, index, ancien, nouveau, 0).map((e, i) => {
    if (i === index) return { ...e, passe: prevu.passe, remplacePar: prevu.remplacePar }
    return e.remplacePar === ancien.id ? { ...e, remplacePar: nouveau.id } : e
  })
}

/**
 * Ce que les séries notées ne disent pas du nouvel exercice, et qu'il faut demander : la charge si elle ne se compte
 * pas pareil (barre, puis haltères), tout si l'un se compte en reps et l'autre en secondes.
 */
export function aDemander(ancien: Exercice, nouveau: Exercice): 'rien' | 'charge' | 'tout' {
  if (ancien.mesure !== nouveau.mesure) return 'tout'
  return ancien.typeCharge === nouveau.typeCharge || nouveau.typeCharge === 'sans-charge' ? 'rien' : 'charge'
}

const quantite = (serie: Serie) => serie.reps ?? serie.secondes ?? 0

/** Les séries d'un exercice, attribuées à un autre. `saisie` : ce qui a été demandé, le même pour toutes. */
export function attribuer(series: Serie[], ancien: Exercice, nouveau: Exercice, saisie: Partial<Saisie>): Serie[] {
  // Le nouvel exercice ne se fait pas côté par côté : une gauche et une droite font une série, la plus faible des deux.
  const gardees = nouveau.parCote
    ? series
    : [
        ...series.filter((s) => s.echauffement),
        ...parRang(series).map((rang) => rang.reduce((a, b) => (quantite(b) < quantite(a) ? b : a))),
      ]
  return gardees.map(({ charge, reps, secondes, cote, ...serie }) => {
    const nouvelle: Serie = { ...serie, exerciceId: nouveau.id }
    const demande = aDemander(ancien, nouveau)
    const chargeGardee = demande === 'rien' ? charge : serie.echauffement ? undefined : saisie.charge
    if (chargeGardee !== undefined && nouveau.typeCharge !== 'sans-charge') nouvelle.charge = chargeGardee
    nouvelle[nouveau.mesure] = demande === 'tout' ? saisie.quantite : (reps ?? secondes)
    if (cote && nouveau.parCote) nouvelle.cote = cote
    return nouvelle
  })
}
