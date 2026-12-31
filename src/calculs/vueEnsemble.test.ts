import { describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import type { ModeleSeance } from '../modele/types'
import { suivre } from './suivi'
import { pasEncoreFaits, vueEnsemble } from './vueEnsemble'

const [ANCIENNE, A, B, C] = ['2025-06-02', '2026-01-06', '2026-02-03', '2026-03-10'] as const
const squat = exercice({ id: 'squat' })
const curl = exercice({ id: 'curl' })

describe('Vue d’ensemble sur 3 mois', () => {
  const seances = [seance(ANCIENNE), seance(A), seance(B), seance(C, { terminee: false })]
  const series = [
    serie(ANCIENNE, { exerciceId: 'squat', charge: 40, reps: 5 }),
    serie(A, { exerciceId: 'squat', charge: 50, reps: 5 }),
    serie(B, { exerciceId: 'squat', charge: 60, reps: 5 }),
    serie(B, { exerciceId: 'squat', charge: 60, reps: 6 }),
    serie(B, { exerciceId: 'curl', charge: 10, reps: 8 }),
    serie(C, { exerciceId: 'squat', charge: 90, reps: 5 }),
  ]
  const suivis = suivre({ exercices: [squat, curl], seances, series, pesees: [] }, C)

  it('compte les séances terminées, les exercices en progrès et un record par séance', () => {
    const bilan = vueEnsemble(suivis.values(), seances, C)
    // Curl : une première fois n'est pas un record. Squat : deux séries en mieux le même jour comptent une fois.
    expect(bilan).toMatchObject({ seances: 2, enProgres: 1, records: 2 })
    expect([...bilan.avecRecord]).toEqual(['squat'])
  })

  it('oublie ce qui a plus de 3 mois', () => {
    expect(vueEnsemble(suivis.values(), seances, '2026-12-01')).toMatchObject({ seances: 0, records: 0 })
  })
})

describe('Exercices du programme pas encore faits', () => {
  const prevu = (exerciceId: string) => ({ exerciceId, series: 3, cibleMin: 5, cibleMax: 5 })
  const modeles: ModeleSeance[] = [
    { id: 'm1', nom: 'Jambes', exercices: [prevu('squat'), prevu('curl')] },
    { id: 'm2', nom: 'Bras', exercices: [prevu('curl'), prevu('disparu')] },
  ]
  const exercices = new Map([squat, curl].map((e) => [e.id, e]))

  it('sont rangés par séance, sans doublon ni exercice inconnu', () => {
    const groupes = pasEncoreFaits(modeles, exercices, () => false)
    expect(groupes.map((g) => [g.modele.nom, g.exercices.map((e) => e.exercice.id)])).toEqual([['Jambes', ['squat', 'curl']]])
    expect(pasEncoreFaits(modeles, exercices, (id) => id === 'squat')[0]!.exercices).toHaveLength(1)
    expect(pasEncoreFaits(modeles, exercices, () => true)).toEqual([])
  })
})
