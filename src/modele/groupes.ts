/** Groupes musculaires proposés, rangés par famille : la famille sert de filtre dans la liste des exercices. */
const FAMILLES: Record<string, string[]> = {
  jambes: ['jambes', 'fessiers', 'ischios', 'adducteurs', 'mollets', 'tibias'],
  dos: ['dos'],
  pectoraux: ['pectoraux'],
  épaules: ['épaules'],
  bras: ['bras'],
  tronc: ['tronc'],
}

export const NOMS_FAMILLES = Object.keys(FAMILLES)
export const GROUPES = Object.values(FAMILLES).flat()

export const dansFamille = (groupe: string, famille: string): boolean =>
  FAMILLES[famille]?.includes(groupe.toLowerCase()) ?? false

export const avecMajuscule = (texte: string): string => texte.charAt(0).toUpperCase() + texte.slice(1)
