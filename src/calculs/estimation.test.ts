import { describe, expect, it, test } from 'vitest'
import { exercice, serie } from '../fictif'
import { estimer1RM, estimerSerie, peseeLaPlusProche } from './estimation'
import { formaterEstimation } from './format'

const JOUR = '2026-03-10'
const PESEES = [{ date: JOUR, valeur: 70 }]

describe('1RM estimé', () => {
  test.each([
    [100, 6, '120 kg'],
    [60, 5, '70 kg'],
    [60, 1, '60 kg'],
    [60, 2, '64 kg'],
    [90, 10, '120 kg'],
  ])('%d kg x %d = %s', (charge, reps, attendu) => {
    expect(formaterEstimation(estimer1RM(charge, reps)!)).toBe(attendu)
  })

  test.each([
    [80, 11],
    [80, 12],
  ])("%d kg x %d = pas d'estimation", (charge, reps) => {
    expect(estimer1RM(charge, reps)).toBeNull()
  })

  it('refuse les valeurs impossibles', () => {
    for (const [charge, reps] of [[0, 5], [-10, 5], [60, 0], [60, 7.5], [NaN, 5]] as const) {
      expect(estimer1RM(charge, reps)).toBeNull()
    }
  })
})

describe('Poids du corps', () => {
  const traction = exercice({ typeCharge: 'poids-du-corps' })

  it('traction +10 kg x 8, à 70 kg = 101,3 kg au total, soit +31,3 kg de lest', () => {
    const e = estimerSerie(traction, serie(JOUR, { charge: 10, reps: 8 }), JOUR, PESEES)!
    expect(formaterEstimation(e.total)).toBe('101,3 kg')
    expect(formaterEstimation(e.lest!)).toBe('31,3 kg')
    expect(e.poidsApproximatif).toBe(false)
  })

  it('sans lest noté, compte seulement le poids du corps', () => {
    const e = estimerSerie(traction, serie(JOUR, { reps: 6 }), JOUR, PESEES)!
    expect(e.total).toBeCloseTo(84)
  })

  it("sans aucune pesée, n'invente pas de poids", () => {
    expect(estimerSerie(traction, serie(JOUR, { reps: 6 }), JOUR, [])).toBeNull()
  })

  it('choisit la pesée la plus proche, avant ou après la séance', () => {
    const pesees = [
      { date: '2026-01-01', valeur: 70 },
      { date: '2026-03-15', valeur: 72 },
    ]
    expect(peseeLaPlusProche(pesees, JOUR)).toEqual({ valeur: 72, approximatif: false })
  })

  it('à 60 jours le poids est fiable, à 61 jours il est approximatif', () => {
    const pesees = [{ date: '2026-03-02', valeur: 70 }]
    expect(peseeLaPlusProche(pesees, '2026-01-01')!.approximatif).toBe(false)
    expect(peseeLaPlusProche(pesees, '2025-12-31')!.approximatif).toBe(true)
  })
})

describe('Séries sans estimation', () => {
  it.each([
    ['échauffement', exercice(), { charge: 40, reps: 5, echauffement: true }],
    ['exercice assisté', exercice({ typeCharge: 'assiste' }), { charge: 10, reps: 5 }],
    ['exercice sans charge', exercice({ typeCharge: 'sans-charge' }), { reps: 5 }],
    ['exercice en secondes', exercice({ mesure: 'secondes' }), { charge: 40, secondes: 20 }],
    ['charge non notée', exercice(), { reps: 5 }],
  ])('%s', (_nom, exo, modif) => {
    expect(estimerSerie(exo, serie(JOUR, modif), JOUR, PESEES)).toBeNull()
  })
})
