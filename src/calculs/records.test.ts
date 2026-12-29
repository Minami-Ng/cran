import { describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import { estNouveauRecord, meilleureSerie, recordsParReps } from './records'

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

describe('Annonce d’un nouveau record', () => {
  const avant = [serie(A, { charge: 100, reps: 3 }), serie(A, { charge: 80, reps: 8 })]
  const annonce = (modif: object, exo = exercice(), anterieures = avant) =>
    estNouveauRecord(exo, serie(B, modif), anterieures)

  it.each([
    ['plus lourd que jamais', { charge: 102.5, reps: 1 }, true],
    ['plus de reps à la même charge', { charge: 80, reps: 9 }, true],
    ['plus lourd pour 5 reps', { charge: 85, reps: 5 }, true],
    ['identique', { charge: 80, reps: 8 }, false],
    ['moins de reps', { charge: 100, reps: 2 }, false],
    ['léger mais plus de reps que d’habitude', { charge: 60, reps: 12 }, false],
    ['échauffement', { charge: 120, reps: 1, echauffement: true }, false],
  ])('%s', (_nom, modif, attendu) => {
    expect(annonce(modif)).toBe(attendu)
  })

  it('la toute première séance n’annonce rien', () => {
    expect(annonce({ charge: 50, reps: 5 }, exercice(), [serie(B, { charge: 40, reps: 5 })])).toBe(false)
  })

  it('exercice assisté : moins d’aide est un record', () => {
    const assiste = exercice({ typeCharge: 'assiste' })
    const passe = [serie(A, { charge: 10, reps: 5 })]
    expect(annonce({ charge: 7.5, reps: 5 }, assiste, passe)).toBe(true)
    expect(annonce({ charge: 12.5, reps: 5 }, assiste, passe)).toBe(false)
  })

  it('en secondes : tenir plus longtemps est un record', () => {
    const planche = exercice({ typeCharge: 'sans-charge', mesure: 'secondes' })
    const passe = [serie(A, { secondes: 25 })]
    expect(annonce({ secondes: 30 }, planche, passe)).toBe(true)
    expect(annonce({ secondes: 25 }, planche, passe)).toBe(false)
  })
})
