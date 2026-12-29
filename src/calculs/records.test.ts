import { describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import { meilleureSerie, recordsParReps } from './records'

const A = '2026-01-06'
const B = '2026-02-03'
const SEANCES = [seance(B), seance(A)]
const resume = (lignes: ReturnType<typeof recordsParReps>) =>
  lignes.map((l) => [l.palier, l.charge, l.record.date])

describe('Tableau des records', () => {
  it('une série de 6 reps compte pour 1, 3 et 5 reps', () => {
    const series = [serie(A, { charge: 100, reps: 6 }), serie(B, { charge: 80, reps: 12 })]
    expect(resume(recordsParReps(exercice(), SEANCES, series))).toEqual([
      [1, 100, A],
      [3, 100, A],
      [5, 100, A],
      [8, 80, B],
      [10, 80, B],
      [12, 80, B],
    ])
  })

  it('ignore les échauffements et garde la première date à égalité', () => {
    const series = [
      serie(B, { charge: 60, reps: 1 }),
      serie(A, { charge: 60, reps: 1 }),
      serie(A, { charge: 90, reps: 1, echauffement: true }),
    ]
    expect(resume(recordsParReps(exercice(), SEANCES, series))).toEqual([[1, 60, A]])
  })

  it('exercice assisté : le record est la plus petite aide', () => {
    const series = [serie(A, { charge: 12, reps: 3 }), serie(B, { charge: 8, reps: 3 })]
    const lignes = recordsParReps(exercice({ typeCharge: 'assiste' }), SEANCES, series)
    expect(resume(lignes)).toEqual([[1, 8, B], [3, 8, B]])
  })

  it('au poids du corps : lest le plus lourd, et record de reps', () => {
    const traction = exercice({ typeCharge: 'poids-du-corps' })
    const series = [serie(A, { reps: 11 }), serie(B, { charge: 10, reps: 5 })]
    expect(resume(recordsParReps(traction, SEANCES, series))[0]).toEqual([1, 10, B])
    expect(meilleureSerie(traction, SEANCES, series)!.serie.reps).toBe(11)
  })

  it('sans charge ou en secondes : pas de tableau de charges', () => {
    const planche = exercice({ typeCharge: 'sans-charge', mesure: 'secondes' })
    const series = [serie(A, { secondes: 25 }), serie(B, { secondes: 30 })]
    expect(recordsParReps(planche, SEANCES, series)).toEqual([])
    expect(meilleureSerie(planche, SEANCES, series)!.serie.secondes).toBe(30)
  })
})
