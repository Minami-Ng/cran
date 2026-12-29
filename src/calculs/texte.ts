/** Texte sans accents ni majuscules, pour chercher et comparer. */
export const simplifier = (texte: string): string =>
  texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ')
