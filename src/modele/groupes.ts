import type { Exercice } from './types'

/** Familles génériques : elles servent de titres et de filtres. Chaque groupe musculaire appartient à une famille. */
const FAMILLES = {
  pectoraux: ['pectoraux'],
  dos: ['haut du dos', 'bas du dos', 'dos', 'lombaires'],
  épaules: ['épaules'],
  bras: ['biceps', 'triceps', 'avant-bras', 'bras'],
  abdos: ['abdos', 'tronc'],
  jambes: ['quadriceps', 'ischios', 'fessiers', 'adducteurs', 'mollets', 'jambes', 'tibias'],
}

export type Famille = keyof typeof FAMILLES
export const NOMS_FAMILLES = Object.keys(FAMILLES) as Famille[]

/** Mots trop larges ou trop rares pour être proposés. Ils restent acceptés, car des exercices importés les utilisent. */
const NON_PROPOSES = ['dos', 'lombaires', 'bras', 'tronc', 'jambes', 'tibias']
export const GROUPES = Object.values(FAMILLES)
  .flat()
  .filter((g) => !NON_PROPOSES.includes(g))

export const familleDe = (groupe: string): Famille | null =>
  NOMS_FAMILLES.find((f) => FAMILLES[f].includes(groupe.toLowerCase())) ?? null

/** Tous les muscles d'un exercice, le principal en premier. */
export const groupesDe = ({ groupe, autresGroupes = [] }: Pick<Exercice, 'groupe' | 'autresGroupes'>): string[] =>
  [groupe, ...autresGroupes].filter(Boolean)

/** Vrai si l'exercice fait travailler cette famille, comme muscle principal ou non. */
export const dansFamille = (exercice: Pick<Exercice, 'groupe' | 'autresGroupes'>, famille: Famille): boolean =>
  groupesDe(exercice).some((g) => familleDe(g) === famille)

export const avecMajuscule = (texte: string): string => texte.charAt(0).toUpperCase() + texte.slice(1)
