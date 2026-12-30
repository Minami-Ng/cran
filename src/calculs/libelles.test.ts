import { describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import { tableauRecords, texteEcart, textePourcent, texteValeur } from './libelles'
import { evolution3Mois, indicateursPour, pointsParSeance } from './progression'

const A = '2026-01-06'
const B = '2026-02-03'
const SEANCES = [seance(A), seance(B)]
const PESEES = [{ date: A, valeur: 70 }]
/** Les espaces insécables des nombres français gênent la comparaison. */
const lisible = (texte: string) => texte.replace(/\s/g, ' ')

describe('Textes de la progression', () => {
  it('évolution en kg et en pourcentage', () => {
    const exo = exercice()
    const series = [serie(A, { charge: 50, reps: 5 }), serie(B, { charge: 60, reps: 5 })]
    const points = pointsParSeance(exo, 'meilleure-charge', SEANCES, series, [])
    const evolution = evolution3Mois(points, B)!
    expect(lisible(texteEcart(exo, 'meilleure-charge', evolution))).toBe('+10 kg')
    expect(lisible(textePourcent(evolution))).toBe('+20 %')
  })

  it('traction +10 kg x 8, à 70 kg : le total et le lest équivalent', () => {
    const traction = exercice({ typeCharge: 'poids-du-corps' })
    const [point] = pointsParSeance(traction, 'estimation', SEANCES, [serie(A, { charge: 10, reps: 8 })], PESEES)
    expect(lisible(texteValeur(traction, 'estimation', point!))).toBe('101,3 kg, soit +31,3 kg de lest')
  })

  it('au poids du corps : les reps d’abord, puis le 1RM estimé dès qu’un lest est noté', () => {
    const traction = exercice({ typeCharge: 'poids-du-corps' })
    expect(indicateursPour(traction, [serie(A, { charge: 0, reps: 8 })])[0]).toBe('meilleure-serie')
    expect(indicateursPour(traction, [serie(A, { charge: 5, reps: 8 })])[0]).toBe('estimation')
  })
})

describe('Tableau des records affiché', () => {
  const tableau = (exo: Parameters<typeof exercice>[0], ...series: ReturnType<typeof serie>[]) =>
    tableauRecords(exercice(exo), SEANCES, series).map((l) => `${l.nom} : ${lisible(l.valeur)}`)

  it.each([
    ['barre', tableau({}, serie(A, { charge: 60, reps: 3 })), ['1 rep ou plus : 60 kg', '3 reps ou plus : 60 kg']],
    ['aide', tableau({ typeCharge: 'assiste' }, serie(A, { charge: 10, reps: 1 })), ["1 rep ou plus : 10 kg d'aide"]],
    ['poids du corps', tableau({ typeCharge: 'poids-du-corps' }, serie(A, { reps: 9 })), ['Le plus de reps : 9 reps']],
    [
      'poids du corps et lest',
      tableau({ typeCharge: 'poids-du-corps' }, serie(A, { reps: 3 }), serie(B, { charge: 10, reps: 1 })),
      ['Le plus de reps : 3 reps', '1 rep ou plus : +10 kg', '3 reps ou plus : sans lest'],
    ],
    ['durée', tableau({ typeCharge: 'sans-charge', mesure: 'secondes' }, serie(A, { secondes: 25 })), ['La plus longue série : 25 s']],
    ['durée avec charge', tableau({ typeCharge: 'machine', mesure: 'secondes' }, serie(A, { charge: 40, secondes: 20 })), ['La plus longue série : 20 s (40 kg)']],
    ['rien de noté', tableau({}), []],
  ])('%s', (_nom, obtenu, attendu) => {
    expect(obtenu).toEqual(attendu)
  })
})
