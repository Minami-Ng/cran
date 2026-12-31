import type { TypeCharge } from './types'

interface InfoTypeCharge {
  nom: string
  /** Ce qu'il faut saisir, en toutes lettres. */
  convention: string
  /** La même chose en deux ou trois mots, sous le nombre à saisir. */
  unite: string
  /** Variation proposée au départ pour les boutons - et +, en kg. */
  pas: number
  /** Vrai si les charges ne se comparent que sur la même machine. */
  memeMachine: boolean
}

export const TYPES_CHARGE: Record<TypeCharge, InfoTypeCharge> = {
  barre: { nom: 'Barre', convention: 'total, barre comprise', unite: 'kg, barre comprise', pas: 2.5, memeMachine: false },
  'barre-guidee': {
    nom: 'Barre guidée (Smith)',
    convention: 'total des disques, sans la barre', unite: 'kg de disques',
    pas: 5,
    memeMachine: true,
  },
  halteres: { nom: 'Haltères', convention: "poids d'un haltère", unite: 'kg par haltère', pas: 2, memeMachine: false },
  machine: { nom: 'Machine ou poulie', convention: 'valeur affichée', unite: 'kg affichés', pas: 5, memeMachine: true },
  'poids-du-corps': {
    nom: 'Poids du corps',
    convention: 'lest ajouté, 0 si aucun', unite: 'kg de lest',
    pas: 2.5,
    memeMachine: false,
  },
  assiste: { nom: 'Assisté', convention: "kg d'aide", unite: "kg d'aide", pas: 2.5, memeMachine: false },
  'sans-charge': { nom: 'Sans charge', convention: '', unite: '', pas: 1, memeMachine: false },
}
