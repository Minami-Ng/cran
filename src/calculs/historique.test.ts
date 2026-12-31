import { describe, expect, it } from 'vitest'
import { seance, serie } from '../fictif'
import { formaterDateLongue, formaterJour, formaterMois } from './format'
import { parExercice, parMois } from './historique'

describe('Historique', () => {
  const seances = [
    seance('2025-12-30'),
    seance('2026-01-06', { id: 'matin', creeLe: 1 }),
    seance('2026-01-06', { id: 'soir', creeLe: 2 }),
    seance('2026-01-08', { terminee: false }),
  ]
  const series = [
    serie('2025-12-30', { reps: 5 }),
    serie('soir', { exerciceId: 'autre', reps: 8, ordre: 2 }),
    serie('soir', { reps: 6, ordre: 1 }),
  ]

  it('range par mois, la plus récente d’abord, sans la séance en cours', () => {
    const mois = parMois(seances, series)
    expect(mois.map((m) => [m.cle, m.seances.map((s) => s.seance.id)])).toEqual([
      ['2026-01', ['soir', 'matin']],
      ['2025-12', ['2025-12-30']],
    ])
    expect(mois[0]!.seances[0]!.series.map((s) => s.ordre)).toEqual([1, 2])
  })

  it('filtre : seulement les séances et les séries de l’exercice', () => {
    const mois = parMois(seances, series, (s) => s.exerciceId === 'exo')
    expect(mois.flatMap((m) => m.seances.map((s) => s.seance.id))).toEqual(['soir', '2025-12-30'])
    expect(mois[0]!.seances[0]!.series).toHaveLength(1)
  })

  it('regroupe les séries par exercice, dans l’ordre où ils ont été faits', () => {
    expect(parExercice(series.slice(1)).map((g) => g.exerciceId)).toEqual(['exo', 'autre'])
  })

  it('écrit les dates en toutes lettres, sans décalage de fuseau', () => {
    expect(formaterJour('2026-01-06')).toBe('mardi 6')
    expect(formaterMois('2026-01-06')).toBe('janvier 2026')
    expect(formaterDateLongue('2026-01-06')).toBe('mardi 6 janvier 2026')
  })
})
