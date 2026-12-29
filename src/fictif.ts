/** Données FICTIVES pour les tests. Ne jamais y mettre de vraies performances. */
import type { Exercice, Seance, Serie } from './modele/types'

export function exercice(modif: Partial<Exercice> = {}): Exercice {
  return {
    id: 'exo',
    nom: 'Exercice fictif',
    alias: [],
    groupe: 'jambes',
    typeCharge: 'barre',
    mesure: 'reps',
    parCote: false,
    pas: 2.5,
    ...modif,
  }
}

export function seance(date: string, modif: Partial<Seance> = {}): Seance {
  return { id: date, date, nom: 'Séance fictive', exercices: [], terminee: true, ...modif }
}

let compteur = 0

/** Série rattachée à la séance dont l'identifiant est sa date. */
export function serie(date: string, modif: Partial<Serie> = {}): Serie {
  compteur += 1
  return {
    id: `serie-${compteur}`,
    seanceId: date,
    exerciceId: 'exo',
    ordre: compteur,
    echauffement: false,
    ...modif,
  }
}
