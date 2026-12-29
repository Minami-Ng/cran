import { describe, expect, it } from 'vitest'
import { exercice, serie } from '../fictif'
import { formaterDate, resumerSeries } from './format'

const J = '2026-03-24'
const resume = (exo: Parameters<typeof exercice>[0], ...modifs: object[]) =>
  resumerSeries(exercice(exo), modifs.map((m) => serie(J, m)))

describe('Affichage des séries', () => {
  it.each([
    ['même charge', resume({}, { charge: 22, reps: 8 }, { charge: 22, reps: 7 }, { charge: 22, reps: 7 }), '22 kg x 8, 7, 7'],
    ['charges différentes', resume({}, { charge: 80, reps: 8 }, { charge: 100, reps: 6 }), '80 kg x 8 · 100 kg x 6'],
    ['demi-kilos', resume({}, { charge: 61.25, reps: 5 }), '61,25 kg x 5'],
    ['poids du corps', resume({ typeCharge: 'poids-du-corps' }, { charge: 0, reps: 10 }, { reps: 9 }), '10, 9 reps'],
    ['lest', resume({ typeCharge: 'poids-du-corps' }, { charge: 10, reps: 8 }), '+10 kg x 8'],
    ['aide', resume({ typeCharge: 'assiste' }, { charge: 10, reps: 5 }), 'aide 10 kg x 5'],
    ['secondes', resume({ typeCharge: 'sans-charge', mesure: 'secondes' }, { secondes: 20 }, { secondes: 25 }), '20, 25 s'],
    ['côtés', resume({ parCote: true }, { charge: 14, reps: 5, cote: 'gauche' }, { charge: 14, reps: 4, cote: 'droite' }), '14 kg x 5 G, 4 D'],
  ])('%s', (_nom, obtenu, attendu) => {
    expect(obtenu).toBe(attendu)
  })

  it('affiche l’année seulement si elle est différente', () => {
    expect(formaterDate(J, '2026-12-01')).toBe('24/03')
    expect(formaterDate(J, '2027-01-05')).toBe('24/03/26')
  })
})
