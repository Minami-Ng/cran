import { describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import { ecartEnJours, reculerDeMois } from './dates'
import { evolution3Mois, evolutionDepuisAvant, indicateursPour, meilleurPoint, pointsParSeance } from './progression'

const A = '2026-01-06'
const B = '2026-02-03'
const C = '2026-03-10'
const valeurs = (points: { valeur: number }[]) => points.map((p) => p.valeur)

describe('Un point par séance', () => {
  const exo = exercice()
  const seances = [seance(C), seance(A), seance(B)]
  const series = [
    serie(C, { charge: 60, reps: 5 }),
    serie(A, { charge: 80, reps: 5, echauffement: true }),
    serie(A, { charge: 50, reps: 5 }),
    serie(A, { charge: 50, reps: 3 }),
    serie(B, { charge: 100, reps: 12 }),
    serie(B, { charge: 200, reps: 1, exerciceId: 'autre' }),
  ]

  it('1RM estimé : meilleure série, dans l’ordre des dates, sans échauffement ni série de plus de 10 reps', () => {
    const points = pointsParSeance(exo, 'estimation', seances, series, [])
    expect(points.map((p) => p.date)).toEqual([A, C])
    expect(points[0]!.valeur).toBeCloseTo(58.33, 2)
    expect(points[1]!.valeur).toBeCloseTo(70)
  })

  it('passer de 8 à 12 reps ne ressemble pas à une baisse : la séance n’a pas de point', () => {
    const estimations = (...reps: number[]) =>
      valeurs(pointsParSeance(exo, 'estimation', [seance(A)], reps.map((r) => serie(A, { charge: 30, reps: r })), []))
    expect(estimations(8, 8, 7)[0]).toBeCloseTo(38)
    expect(estimations(12, 8, 7)).toEqual([])
    expect(estimations(12, 10, 8)[0]).toBeCloseTo(40)
  })

  it('une longue série légère n’efface pas l’estimation d’une série lourde', () => {
    const s = [serie(A, { charge: 100, reps: 3 }), serie(A, { charge: 60, reps: 15 })]
    expect(valeurs(pointsParSeance(exo, 'estimation', [seance(A)], s, []))[0]).toBeCloseTo(110)
  })

  it('meilleure charge et total de reps', () => {
    expect(valeurs(pointsParSeance(exo, 'meilleure-charge', seances, series, []))).toEqual([50, 100, 60])
    expect(valeurs(pointsParSeance(exo, 'total', seances, series, []))).toEqual([8, 12, 5])
  })

  it('séparer gauche et droite ne double pas le total de reps', () => {
    const parCote = exercice({ parCote: true })
    const ensemble = [serie(A, { reps: 5 })]
    const separe = [serie(A, { reps: 5, cote: 'gauche' }), serie(A, { reps: 5, cote: 'droite' })]
    for (const s of [ensemble, separe]) {
      expect(valeurs(pointsParSeance(parCote, 'total', [seance(A)], s, []))).toEqual([5])
    }
  })

  it('exercice assisté : retient la plus petite aide', () => {
    const assiste = exercice({ typeCharge: 'assiste' })
    const s = [serie(A, { charge: 12, reps: 5 }), serie(A, { charge: 8, reps: 3 })]
    expect(valeurs(pointsParSeance(assiste, 'meilleure-charge', [seance(A)], s, []))).toEqual([8])
    expect(indicateursPour(assiste)).not.toContain('estimation')
  })

  it('exercice en secondes : retient la plus longue durée', () => {
    const planche = exercice({ typeCharge: 'sans-charge', mesure: 'secondes' })
    const s = [serie(A, { secondes: 20 }), serie(A, { secondes: 25 })]
    expect(indicateursPour(planche)[0]).toBe('meilleure-serie')
    expect(valeurs(pointsParSeance(planche, 'meilleure-serie', [seance(A)], s, []))).toEqual([25])
  })
})

describe('Évolution sur 3 mois', () => {
  const point = (date: string, valeur: number) => ({ seanceId: date, date, valeur, approximatif: false })

  it('compare la dernière séance à la première des 3 derniers mois', () => {
    const points = [point('2025-10-01', 90), point(A, 50), point(B, 70), point(C, 60)]
    const e = evolution3Mois(points, '2026-03-12')!
    expect([e.de.date, e.a.date]).toEqual([A, C])
    expect(e).toMatchObject({ ecart: 10, sens: 'mieux' })
    expect(e.pourcent).toBeCloseTo(20)
  })

  it('exercice assisté : 4 kg d’aide en moins, c’est mieux', () => {
    expect(evolution3Mois([point(A, 12), point(C, 8)], C, true)).toMatchObject({ ecart: -4, sens: 'mieux' })
  })

  it('après une longue pause, une seule séance récente ne donne pas d’évolution', () => {
    expect(evolution3Mois([point('2025-03-01', 80), point(C, 60)], C)).toBeNull()
    // Après une longue pause, on compare alors à la séance d'avant.
    expect(evolutionDepuisAvant([point('2024-01-01', 90), point('2025-03-01', 80), point(C, 60)])).toMatchObject({ ecart: -20 })
    expect(evolutionDepuisAvant([point(C, 60)])).toBeNull()
  })

  it('pas de pourcentage si le départ est à 0 kg de lest', () => {
    expect(evolution3Mois([point(A, 0), point(C, 5)], C)).toMatchObject({ ecart: 5, pourcent: null })
  })

  it('meilleur point : à égalité, garde la première date', () => {
    expect(meilleurPoint([point(A, 60), point(B, 60), point(C, 50)])!.date).toBe(A)
  })
})

describe('Dates', () => {
  it('compte les jours malgré le changement d’heure et les années bissextiles', () => {
    expect(ecartEnJours('2026-03-28', '2026-03-30')).toBe(2)
    expect(ecartEnJours('2028-02-28', '2028-03-01')).toBe(2)
  })

  it('recule de 3 mois, même en fin de mois ou au changement d’année', () => {
    expect(reculerDeMois('2026-05-31', 3)).toBe('2026-02-28')
    expect(reculerDeMois('2026-01-15', 3)).toBe('2025-10-15')
  })
})
