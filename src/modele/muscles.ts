/** Les muscles qui travaillent vraiment dans un exercice, même si un fichier importé dit seulement « jambes ». */
import { simplifier } from '../calculs/texte'
import { connuDeLaBibliotheque } from './bibliotheque'
import { GROUPES, familleDe, groupesDe } from './groupes'
import type { Exercice } from './types'

/** Mouvements parents, reconnus dans le nom. Le premier qui convient l'emporte : « Squat sauté » est un saut. */
const MOUVEMENTS = [
  ['mollet', 'cheville'],
  ['saut', 'bond', 'reception'],
  ['fente', 'montee sur banc', 'split squat', 'pistol'],
  ['squat', 'presse'],
  ['souleve de terre', 'good morning'],
  ['leg curl', 'nordic'],
  ['hip thrust', 'pont fessier', 'extension de hanche'],
  ['rowing', 'tirage horizontal', 'australienne'],
  ['traction', 'tirage vertical'],
  ['developpe', 'pompe', 'dips'],
  ['ecarte', 'pec deck'],
  ['curl'],
  ['extension triceps', 'extension nuque', 'barre au front'],
  ['elevation'],
  ['planche', 'hollow', 'dead bug', 'roue abdominale'],
  ['crunch', 'releve'],
]

/** Nom simplifié du mouvement (« squat », « souleve de terre »...), ou undefined s'il n'est pas reconnu. */
export function mouvementDe({ nom }: Pick<Exercice, 'nom'>): string | undefined {
  const texte = simplifier(nom)
  return MOUVEMENTS.find((mots) => mots.some((mot) => texte.includes(mot)))?.[0]
}

/** « Saut de cheville inventé » est un saut, même s'il fait surtout travailler les mollets. */
export const estUnSaut = ({ nom }: Pick<Exercice, 'nom'>): boolean => /saut|bond|reception/.test(simplifier(nom))

/** Pour un exercice absent de la bibliothèque : les muscles habituels de son mouvement, le principal en premier. */
const MUSCLES_DU_MOUVEMENT: Record<string, string[]> = {
  mollet: ['mollets'],
  fente: ['quadriceps', 'fessiers'],
  squat: ['quadriceps', 'fessiers'],
  'souleve de terre': ['bas du dos', 'fessiers', 'ischios'],
  'leg curl': ['ischios'],
  'hip thrust': ['fessiers', 'ischios'],
  developpe: ['pectoraux', 'triceps', 'épaules'],
  rowing: ['haut du dos', 'biceps'],
  traction: ['haut du dos', 'biceps'],
  curl: ['biceps'],
  'extension triceps': ['triceps'],
}

/** Un mot large qui ne désigne qu'un muscle suivi. « Bras » et « jambes » en désignent plusieurs : ils restent à préciser. */
const MOT_LARGE: Record<string, string> = { tronc: 'abdos', lombaires: 'bas du dos', dos: 'haut du dos' }

/** Faux pour « jambes », « bras » ou un mot inconnu : on ne sait pas à quel muscle compter la série. */
export const estPrecis = (muscle = ''): boolean => muscle === 'tibias' || GROUPES.includes(muscle)

function preciser(muscle: string, nom: string): string {
  const mot = muscle.toLowerCase()
  if (mot === 'dos' && /lombaire|superman/.test(simplifier(nom))) return 'bas du dos'
  return MOT_LARGE[mot] ?? mot
}

/**
 * Muscles de l'exercice, le principal en premier. Ceux choisis dans l'app l'emportent toujours. Sinon, la bibliothèque,
 * puis le mouvement reconnu dans le nom, complètent ce que dit le fichier importé.
 */
export function musclesDe(exercice: Exercice): string[] {
  const dits = groupesDe(exercice).map((g) => preciser(g, exercice.nom))
  const [principal] = dits
  // `autresGroupes` présent, même vide : les muscles ont été détaillés un par un.
  if (principal && exercice.autresGroupes) return dits
  const connu = connuDeLaBibliotheque(exercice)
  const connus = connu ? groupesDe(connu) : (MUSCLES_DU_MOUVEMENT[mouvementDe(exercice) ?? ''] ?? [])
  // Un muscle précis n'est jamais contredit ; un mot large (« jambes ») l'est par ce qu'on sait de l'exercice.
  const famille = familleDe(exercice.groupe)
  const large = !estPrecis(exercice.groupe.toLowerCase()) && (!famille || connus.some((g) => familleDe(g) === famille))
  return connus.length > 0 && (large || connus[0] === principal) ? connus : dits
}

/** Ceux dont l'app compte les séries, dans l'ordre d'affichage. */
export const MUSCLES_SUIVIS = [
  'pectoraux',
  'haut du dos',
  'bas du dos',
  'épaules',
  'biceps',
  'triceps',
  'abdos',
  'quadriceps',
  'ischios',
  'fessiers',
  'mollets',
] as const
export type Muscle = (typeof MUSCLES_SUIVIS)[number]
