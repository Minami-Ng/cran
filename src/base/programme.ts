import { simplifier } from '../calculs/texte'
import type { Exercice, ModeleSeance, Objectif } from '../modele/types'
import { chargeObligatoire } from '../modele/validation'
import type { BaseCran } from './base'

export interface Usage {
  /** Des séries existent : le type de charge et la mesure ne peuvent plus changer. */
  avecSeries: boolean
  /** Des séries notées côté par côté existent. */
  avecCotes: boolean
  /** Présent quelque part : l'exercice ne peut pas être supprimé. */
  utilise: boolean
}

export async function usageExercice(base: BaseCran, id: string): Promise<Usage> {
  const [series, references, modeles, seances] = await Promise.all([
    base.series.where('exerciceId').equals(id).toArray(),
    base.references.where('exerciceId').equals(id).count(),
    base.modeles.toArray(),
    base.seances.toArray(),
  ])
  const prevu = [...modeles, ...seances].some((m) => m.exercices.some((e) => e.exerciceId === id))
  return {
    avecSeries: series.length > 0,
    avecCotes: series.some((s) => s.cote),
    utilise: series.length > 0 || references > 0 || prevu,
  }
}

/** Crée ou modifie un exercice. Refuse ce qui rendrait l'historique incohérent. */
export async function enregistrerExercice(base: BaseCran, exercice: Exercice): Promise<Exercice> {
  return base.transaction('rw', [base.exercices, base.series, base.references, base.modeles, base.seances], async () => {
    const propre: Exercice = {
      ...exercice,
      nom: exercice.nom.trim(),
      alias: exercice.alias.map((a) => a.trim()).filter(Boolean),
    }
    if (!propre.nom) throw new Error("Donne un nom à l'exercice.")
    if (!(propre.pas > 0)) throw new Error('Le pas des boutons doit être positif.')

    const autres = await base.exercices.filter((e) => e.id !== propre.id).toArray()
    const homonyme = autres.find((e) => simplifier(e.nom) === simplifier(propre.nom))
    if (homonyme) throw new Error(`« ${homonyme.nom} » existe déjà.`)

    const avant = await base.exercices.get(propre.id)
    if (avant && (avant.typeCharge !== propre.typeCharge || avant.mesure !== propre.mesure)) {
      // Un objectif de charge n'a plus de sens si l'exercice se compte autrement.
      delete propre.objectif
    }
    if (avant) {
      const usage = await usageExercice(base, propre.id)
      if (usage.avecSeries && (avant.typeCharge !== propre.typeCharge || avant.mesure !== propre.mesure)) {
        throw new Error('Des séries sont déjà notées : crée plutôt un nouvel exercice.')
      }
      if (usage.avecCotes && !propre.parCote) {
        throw new Error('Des séries sont notées côté par côté : ce réglage ne peut plus être retiré.')
      }
    }
    await base.exercices.put(propre)
    return propre
  })
}

export async function supprimerExercice(base: BaseCran, id: string): Promise<void> {
  await base.transaction('rw', [base.exercices, base.series, base.references, base.modeles, base.seances], async () => {
    if ((await usageExercice(base, id)).utilise) {
      throw new Error('Cet exercice est utilisé : il ne peut pas être supprimé.')
    }
    await base.exercices.delete(id)
  })
}

/** Fixe, change ou retire (sans valeur) l'objectif d'un exercice. */
export async function fixerObjectif(base: BaseCran, exercice: Exercice, objectif?: Objectif): Promise<void> {
  if (objectif && chargeObligatoire(exercice) && !objectif.charge) throw new Error("Indique d'abord la charge.")
  await base.exercices.update(exercice.id, { objectif })
}

export const NOM_NOUVEAU = 'Nouvelle séance'

/** Créée, mais sans nom ni contenu : rien à proposer, rien à garder. */
export const jamaisRemplie = ({ nom, exercices, rappel }: ModeleSeance): boolean =>
  nom === NOM_NOUVEAU && exercices.length === 0 && !rappel

/** Supprime un modèle créé puis refermé sans rien y mettre. */
export async function nettoyerModele(base: BaseCran, modele: ModeleSeance): Promise<void> {
  if (jamaisRemplie(modele)) await base.modeles.delete(modele.id)
}

export async function creerModele(base: BaseCran): Promise<ModeleSeance> {
  const modele: ModeleSeance = { id: crypto.randomUUID(), nom: NOM_NOUVEAU, exercices: [], modifieLe: Date.now() }
  await base.modeles.add(modele)
  return modele
}

/** Enregistre un modèle modifié dans l'app. Un nom vide est remplacé, pour rester choisissable. */
export async function enregistrerModele(base: BaseCran, modele: ModeleSeance): Promise<void> {
  await base.modeles.put({ ...modele, nom: modele.nom.trim() || NOM_NOUVEAU, modifieLe: Date.now() })
}
