import { describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import type { Exercice, ModeleSeance, Seance, Serie } from '../modele/types'
import { suivre } from './suivi'
import { equilibre, meilleuresSeries, pasEncoreFaits, recordsBattus, regularite, reperesDeForce } from './vueEnsemble'

const [ANCIENNE, A, B, C] = ['2025-06-02', '2026-01-06', '2026-02-03', '2026-03-10'] as const
const squat = exercice({ id: 'squat', nom: 'Squat' })
const curl = exercice({ id: 'curl', nom: 'Curl', groupe: 'biceps' })
const pesees = [{ date: B, valeur: 70 }]
const de = (exercices: Exercice[], seances: Seance[], series: Serie[], aujourdhui: string = C) => [
  ...suivre({ exercices, seances, series, pesees }, aujourdhui).values(),
]

describe('Force sur les grands mouvements', () => {
  const seances = [ANCIENNE, A, B, C].map((d) => seance(d))

  it('un exercice par mouvement : le plus pratiqué ces 3 derniers mois, avec le rapport au poids', () => {
    const box = exercice({ id: 'box', nom: 'Box squat' })
    const presse = exercice({ id: 'presse', nom: 'Presse à cuisses', typeCharge: 'machine' })
    const couche = exercice({ id: 'couche', nom: 'Développé couché haltères', typeCharge: 'halteres' })
    const reperes = reperesDeForce(
      de([squat, box, presse, couche, curl], seances, [
        serie(ANCIENNE, { exerciceId: 'squat', charge: 100, reps: 5 }),
        serie(ANCIENNE, { exerciceId: 'couche', charge: 36, reps: 10 }),
        serie(B, { exerciceId: 'box', charge: 54, reps: 5 }),
        serie(C, { exerciceId: 'box', charge: 60, reps: 5 }),
        serie(C, { exerciceId: 'presse', charge: 150, reps: 5 }),
        serie(C, { exerciceId: 'couche', charge: 27, reps: 10 }),
        serie(C, { exerciceId: 'curl', charge: 12, reps: 8 }),
      ]),
      pesees,
      C,
    )
    expect(reperes.map((r) => r.exercice.id)).toEqual(['box', 'couche'])
    expect(reperes[0]!.niveau.valeur).toBeCloseTo(70)
    expect(reperes[0]).toMatchObject({ foisPoids: 1, part: 1, poidsApproximatif: false })
    expect(reperes[0]!.progres!.ecart).toBeCloseTo(7)
    // Un seul haltère : le comparer au poids du corps n'aurait pas de sens.
    expect(reperes[1]).toMatchObject({ foisPoids: null, progres: null, serie: { charge: 27, reps: 10 } })
    expect(reperes[1]!.part).toBeCloseTo(0.75)
  })

  it('une séance légère juste après une lourde ne fait pas baisser le niveau', () => {
    const [lourde, legere, plusTard] = ['2026-02-20', '2026-03-10', '2026-04-10'] as const
    const s = [serie(lourde, { exerciceId: 'squat', charge: 100, reps: 5 }), serie(legere, { exerciceId: 'squat', charge: 80, reps: 5 })]
    const niveau = (series: Serie[], dates: string[]) =>
      reperesDeForce(de([squat], dates.map((d) => seance(d)), series, '2026-04-10'), [], '2026-04-10')[0]!
    expect(niveau(s, [lourde, legere])).toMatchObject({ part: 1, niveau: { date: lourde }, foisPoids: null })
    const ensuite = [...s, serie(plusTard, { exerciceId: 'squat', charge: 90, reps: 5 })]
    expect(niveau(ensuite, [lourde, legere, plusTard]).part).toBeCloseTo(0.9)
  })

  it('première séance : pas de comparaison ; après une longue pause, les anciens repères restent', () => {
    const suivis = de([squat], seances, [serie(ANCIENNE, { exerciceId: 'squat', charge: 60, reps: 5 })])
    expect(reperesDeForce(suivis, pesees, C)).toMatchObject([{ part: null, poidsApproximatif: true }])
  })
})

describe('Régularité', () => {
  it('compte les séances terminées, du lundi au dimanche', () => {
    // Le 13 avril 2026 est un lundi.
    const seances = [
      seance('2026-03-30'),
      seance('2026-04-13'),
      seance('2026-04-19', { id: 'x' }),
      seance('2026-04-14', { terminee: false }),
      seance('2025-01-01'),
    ]
    const semaines = regularite(seances, '2026-04-19', 3)
    expect(semaines).toEqual([
      { lundi: '2026-03-30', seances: 1 },
      { lundi: '2026-04-06', seances: 0 },
      { lundi: '2026-04-13', seances: 2 },
    ])
  })

  it('ne montre aucune semaine vide avant la première séance, ou avant la reprise', () => {
    expect(regularite([seance('2026-04-12')], '2026-04-19')).toHaveLength(2)
    expect(regularite([seance('2025-01-01'), seance('2026-04-12')], '2026-04-19')).toHaveLength(2)
    expect(regularite([seance('2025-01-01')], '2026-04-19')).toEqual([])
  })
})

describe('Équilibre entre les muscles', () => {
  const fente = exercice({ id: 'fente', parCote: true })
  const pompes = exercice({ id: 'pompes', groupe: 'pectoraux', typeCharge: 'sans-charge' })

  it('séries des 4 dernières semaines ; gauche et droite comptent pour une, et un oubli reste visible', () => {
    const suivis = de([fente, curl], [seance(A), seance(C)], [
      serie(A, { exerciceId: 'curl', charge: 10, reps: 8 }),
      serie(C, { exerciceId: 'fente', charge: 10, reps: 8, cote: 'gauche' }),
      serie(C, { exerciceId: 'fente', charge: 10, reps: 8, cote: 'droite' }),
      serie(C, { exerciceId: 'fente', charge: 10, reps: 8 }),
    ])
    expect(equilibre(suivis, [pompes], C)).toEqual([
      { famille: 'pectoraux', series: 0 },
      { famille: 'bras', series: 0 },
      { famille: 'jambes', series: 2 },
    ])
    expect(equilibre(suivis, [pompes], '2026-12-01')).toEqual([])
  })
})

describe('Records', () => {
  const seances = [seance(ANCIENNE), seance(A), seance(B), seance(C, { terminee: false })]
  const suivis = de([squat, curl], seances, [
    serie(ANCIENNE, { exerciceId: 'squat', charge: 40, reps: 5 }),
    serie(A, { exerciceId: 'squat', charge: 50, reps: 5 }),
    serie(B, { exerciceId: 'squat', charge: 60, reps: 5 }),
    serie(B, { exerciceId: 'squat', charge: 60, reps: 6 }),
    serie(B, { exerciceId: 'curl', charge: 10, reps: 8 }),
    serie(C, { exerciceId: 'squat', charge: 90, reps: 5 }),
  ])

  it('battus en 3 mois : un par séance, le plus récent d’abord, avec le gain ; jamais la première fois', () => {
    const battus = recordsBattus(suivis, pesees, C)
    expect(battus.map((r) => [r.suivi.exercice.id, r.date, r.serie.reps])).toEqual([['squat', B, 6], ['squat', A, 5]])
    expect(battus[0]!.gain).toBeCloseTo(72 - 58.33, 1)
    expect(recordsBattus(suivis, pesees, '2026-12-01')).toEqual([])
  })

  it('la meilleure série de chaque exercice, même au-delà de 10 reps', () => {
    const mollets = exercice({ id: 'mollets', nom: 'Mollets', typeCharge: 'machine' })
    const aide = exercice({ id: 'aide', nom: 'Traction aidée', typeCharge: 'assiste' })
    const pompes = exercice({ id: 'pompes', nom: 'Pompes', typeCharge: 'sans-charge' })
    const meilleures = meilleuresSeries(
      de([mollets, aide, pompes], [seance(A), seance(B)], [
        serie(A, { exerciceId: 'mollets', charge: 73, reps: 12 }),
        serie(B, { exerciceId: 'mollets', charge: 64, reps: 9 }),
        serie(A, { exerciceId: 'aide', charge: 15, reps: 10 }),
        serie(B, { exerciceId: 'aide', charge: 10, reps: 5 }),
        serie(B, { exerciceId: 'aide', charge: 10, reps: 6 }),
        serie(A, { exerciceId: 'pompes', reps: 20 }),
        serie(B, { exerciceId: 'pompes', reps: 20 }),
      ]),
      pesees,
    )
    const resume = Object.fromEntries(meilleures.map((r) => [r.suivi.exercice.id, [r.serie.charge, r.serie.reps, r.date]]))
    expect(resume).toEqual({ mollets: [73, 12, A], aide: [10, 6, B], pompes: [undefined, 20, A] })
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
