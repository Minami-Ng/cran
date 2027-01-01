import 'fake-indexeddb/auto'
import programmeExemple from '../../exemples/programme-exemple.json?raw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import { BaseCran } from './base'
import { ErreurFichier, ajouterContenu, exporter, lireFichier, remplacerTout } from './sauvegarde'

const J = '2026-01-06'
let base: BaseCran
const tout = async () => {
  const { exporteLe: _date, ...reste } = JSON.parse(await exporter(base))
  return reste
}

beforeEach(async () => {
  base = new BaseCran()
  await base.exercices.add(exercice({ alias: ['Élévation'], objectif: { charge: 30, quantite: 5 } }))
  await base.modeles.add({ id: 'm', nom: 'Modèle', jour: 'jeudi', exercices: [{ exerciceId: 'exo', series: 3, cibleMin: 5, cibleMax: 5 }] })
  await base.seances.add(seance(J, { note: 'Bonne séance', terminee: false }))
  await base.series.bulkAdd([serie(J, { charge: 22.5, reps: 5 }), serie(J, { reps: 8, note: 'texte d’origine' })])
  await base.pesees.add({ date: J, valeur: 70 })
  await base.references.add({ id: 'r', exerciceId: 'exo', source: 'Ancienne app', charge: 80, reps: 5 })
})
afterEach(() => base.delete())

describe('Sauvegarde', () => {
  it('exporter, tout effacer, importer : tout revient à l’identique', async () => {
    const avant = await tout()
    const fichier = await exporter(base)
    await base.delete()
    base = new BaseCran()
    await remplacerTout(base, lireFichier(fichier))
    expect(await tout()).toEqual(avant)
  })

  it('importer dans une app vide rend aussi la séance en cours', async () => {
    const avant = await tout()
    const fichier = await exporter(base)
    await base.delete()
    base = new BaseCran()
    await ajouterContenu(base, lireFichier(fichier))
    expect(await tout()).toEqual(avant)
  })

  it('importer deux fois le même fichier ne crée aucun doublon', async () => {
    const avant = await tout()
    const bilan = await ajouterContenu(base, lireFichier(await exporter(base)))
    expect(Object.values(bilan).every((n) => n === 0)).toBe(true)
    expect(await tout()).toEqual(avant)
  })

  it('« ajouter » n’écrase pas ce qui existe et ne remplace pas la séance en cours', async () => {
    const fichier = lireFichier(await exporter(base))
    fichier.exercices[0]!.nom = 'Autre nom'
    fichier.seances.push(seance('2026-01-01', { terminee: false }))
    await ajouterContenu(base, fichier)
    expect((await base.exercices.get('exo'))!.nom).toBe('Exercice fictif')
    expect(await base.seances.filter((s) => !s.terminee).count()).toBe(1)
  })

  it.each([
    ['pas du JSON', 'bonjour', 'pas lisible'],
    ['autre application', '{"app":"autre"}', 'ne vient pas de'],
    ['version plus récente', '{"app":"cran","format":99}', 'version plus récente'],
    ['élément incorrect', '{"app":"cran","format":1,"pesees":[{"date":"hier","valeur":70}]}', 'pesees'],
    ['heure impossible', `{"app":"cran","format":1,"seances":[{"id":"a","date":"${J}","nom":"A","terminee":true,"exercices":[],"heureFin":"25:00"}]}`, 'seances'],
    ['objectif impossible', '{"app":"cran","format":1,"exercices":[{"id":"a","nom":"A","alias":[],"groupe":"","typeCharge":"barre","mesure":"reps","parCote":false,"pas":2.5,"objectif":{"charge":100}}]}', 'exercices'],
    ['jour inconnu', '{"app":"cran","format":1,"modeles":[{"id":"a","nom":"A","jour":"demain","exercices":[]}]}', 'modeles'],
    ['doublon', `{"app":"cran","format":1,"pesees":[{"date":"${J}","valeur":70},{"date":"${J}","valeur":71}]}`, 'doublon'],
  ])('refuse un fichier incorrect : %s', (_nom, texte, message) => {
    expect(() => lireFichier(texte)).toThrow(message)
  })

  it('fichier incomplet : rien n’est effacé', async () => {
    const avant = await tout()
    const fichier = lireFichier(await exporter(base))
    fichier.exercices = []
    await expect(remplacerTout(base, fichier)).rejects.toThrow(ErreurFichier)
    expect(await tout()).toEqual(avant)
  })

  it('le programme d’exemple du dépôt est valide', async () => {
    const contenu = lireFichier(programmeExemple)
    expect(await ajouterContenu(base, contenu)).toMatchObject({ exercices: 4, modeles: 1 })
  })
})
