import { describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import { suivre } from './suivi'

const A = '2026-01-06'
const B = '2026-02-03'
const C = '2026-03-10'
const squat = exercice({ id: 'squat' })
const curl = exercice({ id: 'curl' })
const jamaisFait = exercice({ id: 'autre' })
const series = [
  serie(A, { exerciceId: 'squat', charge: 50, reps: 5 }),
  serie(B, { exerciceId: 'squat', charge: 60, reps: 5 }),
  serie(B, { exerciceId: 'curl', charge: 10, reps: 12 }),
  serie(C, { exerciceId: 'squat', charge: 20, reps: 5 }),
]
const donnees = { exercices: [jamaisFait, curl, squat], seances: [seance(A), seance(B), seance(C, { terminee: false })], series, pesees: [] }

describe('Exercices suivis', () => {
  it('seulement ceux déjà faits, le plus récent d’abord, dans l’ordre de la séance', () => {
    expect([...suivre(donnees, C).keys()]).toEqual(['squat', 'curl'])
  })

  it('la séance en cours ne compte pas : à moitié faite, elle ressemblerait à une baisse', () => {
    const suivi = suivre(donnees, C).get('squat')!
    expect(suivi.derniere).toMatchObject({ date: B, series: [{ charge: 60 }] })
    expect(suivi.evolution).toMatchObject({ sens: 'mieux' })
    expect(suivi.evolution!.pourcent).toBeCloseTo(20)
  })

  it('que des séries de plus de 10 reps : la charge s’affiche à la place du 1RM estimé', () => {
    const suivi = suivre(donnees, C).get('curl')!
    expect(suivi.indicateur).toBe('meilleure-charge')
    expect(suivi.courbes[0]).toMatchObject({ indicateur: 'estimation', points: [] })
  })

  it('un exercice seulement échauffé n’apparaît pas', () => {
    const echauffement = [serie(A, { exerciceId: 'squat', charge: 20, reps: 5, echauffement: true })]
    expect(suivre({ ...donnees, series: echauffement }, C).size).toBe(0)
  })
})
