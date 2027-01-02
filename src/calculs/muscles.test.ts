import { describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import type { Serie } from '../modele/types'
import { formaterDelai } from './format'
import { bilanDesMuscles, prevuPour } from './muscles'

const AUJ = '2026-03-20'
const EXERCICES = [
  exercice({ id: 'dc', nom: 'Développé couché barre', groupe: 'pectoraux' }), // triceps et épaules pour moitié
  exercice({ id: 'mil', nom: 'Développé militaire barre', groupe: 'épaules' }),
  exercice({ id: 'curl', nom: 'Curl barre', groupe: 'bras' }),
  exercice({ id: 'saut', nom: 'Saut vertical', groupe: 'jambes' }),
  exercice({ id: 'flou', nom: 'Exercice inventé', groupe: 'jambes' }),
]
const faire = (date: string, exerciceId: string, nombre: number, modif: Partial<Serie> = {}) =>
  Array.from({ length: nombre }, () => serie(date, { exerciceId, charge: 40, reps: 8, ...modif }))
const bilan = (series: Serie[], aujourdhui = AUJ) =>
  bilanDesMuscles(
    { exercices: EXERCICES, seances: [...new Set(series.map((s) => s.seanceId))].map((d) => seance(d)), series },
    aujourdhui,
  )
const totaux = (b: ReturnType<typeof bilan>) =>
  Object.fromEntries(b.muscles.filter((m) => m.series > 0).map((m) => [m.muscle, m.series]))

describe('Séries par muscle', () => {
  it('une série pour le muscle principal, une demie pour les autres', () => {
    const b = bilan([...faire('2026-03-18', 'dc', 3), ...faire('2026-03-20', 'mil', 2)])
    expect(totaux(b)).toEqual({ pectoraux: 3, épaules: 3.5, triceps: 2.5 })
    expect(b.muscles.find((m) => m.muscle === 'épaules')!.travail.map((t) => [t.exercice.id, t.series, t.compte])).toEqual([
      ['mil', 2, 2],
      ['dc', 3, 1.5],
    ])
  })

  it('sur 7 jours : une séance par semaine ne compte jamais deux fois', () => {
    const series = [...faire('2026-03-13', 'curl', 4), ...faire('2026-03-20', 'curl', 3)]
    expect(totaux(bilan(series))).toEqual({ biceps: 3 })
    expect(totaux(bilan(series.slice(0, 4), '2026-03-19'))).toEqual({ biceps: 4 })
  })

  it('ni échauffement, ni saut ; un côté vaut une demi-série ; un muscle flou est signalé', () => {
    const b = bilan([
      ...faire(AUJ, 'curl', 2, { echauffement: true }),
      ...faire(AUJ, 'saut', 4),
      ...faire(AUJ, 'mil', 2, { cote: 'gauche' }),
      ...faire(AUJ, 'flou', 3),
    ])
    expect(totaux(b)).toEqual({ épaules: 1, triceps: 0.5 })
    expect(b.aPreciser.map((e) => e.id)).toEqual(['flou'])
  })

  it('une séance en cours ou abandonnée ne compte pas', () => {
    const b = bilanDesMuscles(
      { exercices: EXERCICES, seances: [seance(AUJ, { terminee: false })], series: faire(AUJ, 'curl', 3) },
      AUJ,
    )
    expect(totaux(b)).toEqual({})
  })
})

describe('Muscles laissés de côté', () => {
  const noms = (series: Serie[], aujourdhui?: string) => bilan(series, aujourdhui).oublies.map((m) => m.muscle)
  const avant = [...faire('2026-03-01', 'mil', 3), ...faire('2026-03-12', 'curl', 3)]

  it('le moins de séries d’abord, puis le plus ancien ; un travail secondaire ne suffit pas', () => {
    const oublies = noms([...avant, ...faire('2026-03-19', 'dc', 4)])
    expect(oublies).not.toContain('pectoraux')
    expect(oublies).toContain('abdos') // jamais fait
    expect(oublies.indexOf('épaules')).toBeGreaterThan(oublies.indexOf('biceps')) // 2 séries par les développés couchés
  })

  it('un muscle qui a ses 4 séries grâce à d’autres exercices n’est pas signalé', () => {
    expect(noms([...avant, ...faire('2026-03-19', 'dc', 7)])).toContain('épaules') // 3,5
    expect(noms([...avant, ...faire('2026-03-19', 'dc', 8)])).not.toContain('épaules')
  })

  it('7 jours tout juste : rien à signaler', () => {
    expect(noms([...avant, ...faire('2026-03-19', 'dc', 4)], '2026-03-19')).not.toContain('biceps')
  })

  it('rien au tout début, ni après une pause', () => {
    expect(noms(faire('2026-03-19', 'dc', 4))).toEqual([])
    expect(noms(avant)).toEqual([])
  })
})

it('où le muscle est prévu, comme muscle principal', () => {
  const prevu = (exerciceId: string) => ({ exerciceId, series: 3, cibleMin: 5, cibleMax: 5 })
  const modeles = [
    { id: 'a', nom: 'Essai A', exercices: [prevu('dc'), prevu('mil')] },
    { id: 'b', nom: 'Essai B', exercices: [prevu('dc')] },
  ]
  expect(prevuPour('épaules', modeles, EXERCICES).map((p) => [p.modele.nom, p.exercice.id, p.series])).toEqual([['Essai A', 'mil', 3]])
})

it('dit depuis combien de temps', () => {
  const delais = ['2026-03-19', '2026-03-06', '2026-03-05', '2026-01-10', '2024-11-20', '2023-12-20'].map((d) => formaterDelai(d, AUJ))
  expect(delais).toEqual(['hier', 'il y a 14 jours', 'il y a 2 semaines', 'il y a 2 mois', 'il y a 15 mois', 'il y a 2 ans'])
})
