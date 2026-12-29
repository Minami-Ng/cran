const nombre = (max: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: max })
const UNE_DECIMALE = nombre(1)
const DEUX_DECIMALES = nombre(2)

/** Charge saisie : garde les disques de 1,25 kg. Exemple : 61,25 kg. */
export const formaterCharge = (kg: number): string => `${DEUX_DECIMALES.format(kg)} kg`

/** Résultat d'un calcul : une décimale suffit. Exemple : 101,3 kg. */
export const formaterEstimation = (kg: number): string => `${UNE_DECIMALE.format(kg)} kg`
