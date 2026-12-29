import { describe, expect, it } from 'vitest'
import { seance, serie } from '../fictif'
import { dernierePerformance, preremplir } from './preremplissage'

const A = '2026-01-06'
const B = '2026-01-13'
const PREVU = { exerciceId: 'exo', series: 3, cibleMin: 3, cibleMax: 5, chargeDepart: 40 }
const avant = [serie(A, { charge: 50, reps: 5 }), serie(A, { charge: 50, reps: 5 }), serie(A, { charge: 50, reps: 4 })]

describe('Dernière performance', () => {
  it('prend la séance précédente, sans échauffement et sans la séance en cours', () => {
    const series = [
      serie('2026-01-01', { charge: 45, reps: 5 }),
      serie(A, { charge: 20, reps: 10, echauffement: true }),
      ...avant,
      serie(B, { charge: 55, reps: 5 }),
    ]
    const seances = [seance(B), seance('2026-01-01'), seance(A)]
    const p = dernierePerformance('exo', seances, series, seance(B))!
    expect([p.date, p.series.map((s) => s.reps)]).toEqual([A, [5, 5, 4]])
  })

  it('null la première fois', () => {
    expect(dernierePerformance('exo', [seance(B)], [], seance(B))).toBeNull()
  })
})

describe('Série proposée', () => {
  it('même rang que la dernière fois', () => {
    expect(preremplir(PREVU, avant, [], null)).toEqual({ charge: 50, quantite: 5 })
    const deux = [serie(B, { charge: 50, reps: 5 }), serie(B, { charge: 50, reps: 5 })]
    expect(preremplir(PREVU, avant, deux, null)).toEqual({ charge: 50, quantite: 4 })
  })

  it('garde la nouvelle charge si je l’ai augmentée aujourd’hui', () => {
    expect(preremplir(PREVU, avant, [serie(B, { charge: 52.5, reps: 5 })], null).charge).toBe(52.5)
  })

  it('respecte les montées en charge de la dernière fois', () => {
    const montee = [serie(A, { charge: 80, reps: 8 }), serie(A, { charge: 100, reps: 6 })]
    expect(preremplir(PREVU, montee, [serie(B, { charge: 85, reps: 8 })], null)).toEqual({ charge: 100, quantite: 6 })
  })

  it('première fois : charge de départ et bas de la fourchette, sans inventer de charge', () => {
    expect(preremplir(PREVU, [], [], null)).toEqual({ charge: 40, quantite: 3 })
    expect(preremplir({ ...PREVU, chargeDepart: undefined }, [], [], null)).toEqual({ charge: undefined, quantite: 3 })
  })

  it('série en plus de la dernière fois : reprend celle d’avant', () => {
    const trois = [50, 50, 50].map((charge) => serie(B, { charge, reps: 5 }))
    expect(preremplir(PREVU, avant, trois, null)).toEqual({ charge: 50, quantite: 5 })
  })

  it('deuxième côté : même charge que le premier', () => {
    const gauche = serie(B, { charge: 14, reps: 6, cote: 'gauche' })
    expect(preremplir(PREVU, [], [gauche], 'droite')).toEqual({ charge: 14, quantite: 6 })
  })
})
