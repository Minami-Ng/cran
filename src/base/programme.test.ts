import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import type { ModeleSeance } from '../modele/types'
import { BaseCran } from './base'
import {
  creerModele,
  enregistrerExercice,
  enregistrerModele,
  fixerObjectif,
  nettoyerModele,
  supprimerExercice,
} from './programme'
import { ajouterContenu, exporter, lireFichier } from './sauvegarde'
import { choisirSansMatch, demarrerSeance, terminerSeance } from './seances'

const J = '2026-01-06'
let base: BaseCran
const modele = (modif: Partial<ModeleSeance> = {}): ModeleSeance => ({
  id: 'm',
  nom: 'Modèle',
  exercices: [
    { exerciceId: 'exo', series: 3, cibleMin: 5, cibleMax: 5, serieEnPlus: true },
    { exerciceId: 'autre', series: 2, cibleMin: 8, cibleMax: 8 },
  ],
  ...modif,
})

beforeEach(async () => {
  base = new BaseCran()
  await base.exercices.bulkAdd([exercice({ nom: 'Développé' }), exercice({ id: 'autre', nom: 'Autre' })])
})
afterEach(() => base.delete())

describe('Exercices', () => {
  it('refuse un nom vide ou déjà pris, même écrit autrement', async () => {
    await expect(enregistrerExercice(base, exercice({ id: 'n', nom: '  ' }))).rejects.toThrow('nom')
    await expect(enregistrerExercice(base, exercice({ id: 'n', nom: ' DEVELOPPE ' }))).rejects.toThrow('existe déjà')
    expect(await base.exercices.count()).toBe(2)
  })

  it('le type de charge et la mesure ne changent plus dès qu’une série est notée', async () => {
    await enregistrerExercice(base, exercice({ nom: 'Développé', typeCharge: 'halteres' }))
    await base.seances.add(seance(J))
    await base.series.add(serie(J, { charge: 20, reps: 5 }))
    await expect(enregistrerExercice(base, exercice({ nom: 'Développé', typeCharge: 'barre' }))).rejects.toThrow('déjà notées')
    await expect(
      enregistrerExercice(base, exercice({ nom: 'Développé', typeCharge: 'halteres', mesure: 'secondes' })),
    ).rejects.toThrow('déjà notées')
    // Le nom, lui, reste modifiable.
    await enregistrerExercice(base, exercice({ nom: 'Développé couché', typeCharge: 'halteres' }))
    expect(await base.exercices.get('exo')).toMatchObject({ nom: 'Développé couché', typeCharge: 'halteres' })
  })

  it('« un côté à la fois » ne se retire plus si des côtés sont notés', async () => {
    await base.exercices.update('exo', { parCote: true })
    await base.seances.add(seance(J))
    await base.series.add(serie(J, { charge: 20, reps: 5, cote: 'gauche' }))
    await expect(enregistrerExercice(base, exercice({ nom: 'Développé' }))).rejects.toThrow('côté')
  })

  it('un objectif se fixe et se retire ; il tombe si l’exercice se compte autrement', async () => {
    const exo = exercice({ nom: 'Développé' })
    const objectif = async () => (await base.exercices.get('exo'))!.objectif
    await expect(fixerObjectif(base, exo, { quantite: 5 })).rejects.toThrow('charge')
    await fixerObjectif(base, exo, { charge: 60, quantite: 5 })
    await enregistrerExercice(base, { ...(await base.exercices.get('exo'))!, nom: 'Développé couché' })
    expect(await objectif()).toEqual({ charge: 60, quantite: 5 })
    await enregistrerExercice(base, { ...(await base.exercices.get('exo'))!, typeCharge: 'sans-charge' })
    expect(await objectif()).toBeUndefined()
    await fixerObjectif(base, { ...exo, typeCharge: 'sans-charge' }, { quantite: 20 })
    await fixerObjectif(base, exo)
    expect(await base.exercices.get('exo')).not.toHaveProperty('objectif')
  })

  it('ne supprime qu’un exercice jamais utilisé', async () => {
    await base.modeles.add(modele({ exercices: [{ exerciceId: 'exo', series: 1, cibleMin: 1, cibleMax: 1 }] }))
    await expect(supprimerExercice(base, 'exo')).rejects.toThrow('utilisé')
    await supprimerExercice(base, 'autre')
    expect(await base.exercices.count()).toBe(1)
  })
})

describe('Modèles', () => {
  it('un modèle refermé sans rien y mettre disparaît, un modèle nommé reste', async () => {
    const vide = await creerModele(base)
    await nettoyerModele(base, vide)
    expect(await base.modeles.count()).toBe(0)
    await enregistrerModele(base, { ...vide, nom: 'Bras' })
    await nettoyerModele(base, { ...vide, nom: 'Bras' })
    expect(await base.modeles.count()).toBe(1)
  })

  it('modifier un modèle ne change pas une séance déjà commencée', async () => {
    await base.modeles.add(modele())
    await demarrerSeance(base, { ...modele(), modeleId: 'm' })
    await enregistrerModele(base, modele({ exercices: [] }))
    expect((await base.seances.toArray())[0]!.exercices).toHaveLength(2)
  })

  it('un fichier de programme met à jour un modèle, sauf s’il a été modifié dans l’app', async () => {
    const importer = async (nom: string) =>
      ajouterContenu(base, lireFichier(JSON.stringify({ app: 'cran', format: 1, modeles: [modele({ nom })] })))
    await importer('Version 1')
    expect(await importer('Version 2')).toMatchObject({ modeles: 0, modelesMisAJour: 1 })
    expect((await base.modeles.get('m'))!.nom).toBe('Version 2')

    await enregistrerModele(base, modele({ nom: 'À moi' }))
    expect(await importer('Version 3')).toMatchObject({ modelesMisAJour: 0 })
    expect((await base.modeles.get('m'))!.nom).toBe('À moi')
  })

  it('une sauvegarde avec des séances ne modifie aucun modèle existant', async () => {
    await base.modeles.add(modele({ nom: 'Ancien' }))
    await base.seances.add(seance(J))
    const fichier = lireFichier(await exporter(base))
    await base.modeles.put(modele({ nom: 'Actuel' }))
    await ajouterContenu(base, fichier)
    expect((await base.modeles.get('m'))!.nom).toBe('Actuel')
  })
})

describe('Semaine sans match', () => {
  const series = async () => (await base.seances.toArray()).at(-1)!.exercices.map((e) => e.series)
  const sansMatch = async (oui: boolean) =>
    choisirSansMatch(base, (await base.seances.filter((s) => !s.terminee).first())!, oui)

  it('ajoute une série aux seuls exercices prévus pour cela', async () => {
    await demarrerSeance(base, modele())
    await sansMatch(true)
    expect(await series()).toEqual([4, 2])
    await sansMatch(false)
    expect(await series()).toEqual([3, 2])
  })

  it('« refaire la dernière » ne garde pas la série en plus, et ne l’ajoute pas deux fois', async () => {
    await base.seances.add(seance(J))
    await demarrerSeance(base, modele())
    await sansMatch(true)
    const premiere = (await base.seances.filter((s) => !s.terminee).first())!
    await terminerSeance(base, premiere.id)
    const lancer = async (oui: boolean) => {
      await demarrerSeance(base, premiere)
      await sansMatch(oui)
      const s = (await base.seances.filter((x) => !x.terminee).first())!
      await terminerSeance(base, s.id)
      return s.exercices.map((e) => e.series)
    }
    expect(await lancer(false)).toEqual([3, 2])
    expect(await lancer(true)).toEqual([4, 2])
  })
})
