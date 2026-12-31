import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { exercice, seance } from '../fictif'
import { BaseCran, NOM_BASE, enregistrerSerie, enregistrerSeries } from './base'

const SERIE = { seanceId: '2026-01-06', exerciceId: 'exo', charge: 50, reps: 5, echauffement: false }
let base: BaseCran

beforeEach(async () => {
  base = new BaseCran()
  await base.exercices.add(exercice())
  await base.seances.add(seance('2026-01-06', { terminee: false }))
})
afterEach(() => base.delete())

describe('Base de données locale', () => {
  it('porte un nom propre à cette app', () => {
    expect(NOM_BASE).toMatch(/^cran-/)
  })

  it('garde les séries et la séance en cours après une fermeture de l’app', async () => {
    await enregistrerSerie(base, SERIE)
    await enregistrerSerie(base, { ...SERIE, reps: 4 })
    base.close()

    base = new BaseCran()
    const series = await base.series.where('seanceId').equals('2026-01-06').sortBy('ordre')
    expect(series.map((s) => [s.ordre, s.charge, s.reps])).toEqual([[1, 50, 5], [2, 50, 4]])
    expect((await base.seances.get('2026-01-06'))!.terminee).toBe(false)
  })

  it('superset : toutes les séries du tour, ou aucune', async () => {
    expect((await enregistrerSeries(base, [SERIE, SERIE])).map((s) => s.ordre)).toEqual([1, 2])
    await expect(enregistrerSeries(base, [SERIE, { ...SERIE, reps: 0 }])).rejects.toThrow('Indique au moins 1 rep.')
    expect(await base.series.count()).toBe(2)
  })

  it('numérote correctement deux appuis simultanés', async () => {
    const series = await Promise.all([enregistrerSerie(base, SERIE), enregistrerSerie(base, SERIE)])
    expect(series.map((s) => s.ordre).sort()).toEqual([1, 2])
  })

  it.each([
    ['0 rep', { reps: 0 }, 'Indique au moins 1 rep.'],
    ['charge négative', { charge: -5 }, 'La charge doit être positive.'],
    ['secondes sur un exercice en reps', { secondes: 20 }, 'Cet exercice se compte en reps, pas en secondes.'],
    ['côté sur un exercice sans côté', { cote: 'gauche' as const }, 'Cet exercice ne se fait pas côté par côté.'],
    ['exercice inconnu', { exerciceId: 'inconnu' }, 'Exercice introuvable.'],
    ['séance inconnue', { seanceId: 'inconnue' }, 'Séance introuvable.'],
  ])('refuse une série incorrecte : %s', async (_nom, modif, message) => {
    await expect(enregistrerSerie(base, { ...SERIE, ...modif })).rejects.toThrow(message)
    expect(await base.series.count()).toBe(0)
  })
})
