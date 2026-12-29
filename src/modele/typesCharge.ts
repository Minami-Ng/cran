import type { TypeCharge } from './types'

interface InfoTypeCharge {
  nom: string
  /** Ce qu'il faut saisir. À afficher à côté du champ. */
  convention: string
  /** Vrai si les charges ne se comparent que sur la même machine. */
  memeMachine: boolean
}

export const TYPES_CHARGE: Record<TypeCharge, InfoTypeCharge> = {
  barre: { nom: 'Barre', convention: 'total, barre comprise', memeMachine: false },
  'barre-guidee': {
    nom: 'Barre guidée (Smith)',
    convention: 'total des disques, sans la barre',
    memeMachine: true,
  },
  halteres: { nom: 'Haltères', convention: "poids d'un haltère", memeMachine: false },
  machine: { nom: 'Machine ou poulie', convention: 'valeur affichée', memeMachine: true },
  'poids-du-corps': {
    nom: 'Poids du corps',
    convention: 'lest ajouté, 0 si aucun',
    memeMachine: false,
  },
  assiste: { nom: 'Assisté', convention: "kg d'aide", memeMachine: false },
  'sans-charge': { nom: 'Sans charge', convention: '', memeMachine: false },
}
