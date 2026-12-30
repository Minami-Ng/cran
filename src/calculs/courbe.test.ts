import { describe, expect, it, test } from 'vitest'
import { graduations, graduationsDates, pauseEntre, plusProche } from './courbe'

describe('Axe des valeurs', () => {
  test.each([
    ['charges', [50, 70], false, [50, 55, 60, 65, 70]],
    ['reps : jamais de demi-rep', [7, 10], true, [7, 8, 9, 10]],
    ['total de reps', [18, 27], true, [15, 20, 25, 30]],
    ['aide', [5, 12.5], false, [4, 6, 8, 10, 12, 14]],
  ])('%s', (_nom, valeurs, entieres, attendu) => {
    expect(graduations(valeurs, entieres)).toEqual(attendu)
  })

  it('encadre toujours les valeurs, avec des graduations peu nombreuses et sans descendre sous 0', () => {
    for (const valeurs of [[0], [1], [2, 3], [100], [0, 200], [61.25, 62.5], [3, 480], [33.3, 101.7]]) {
      for (const entieres of [true, false]) {
        const g = graduations(valeurs, entieres)
        expect(g[0]).toBeGreaterThanOrEqual(0)
        expect(g[0]).toBeLessThanOrEqual(Math.min(...valeurs))
        expect(g.at(-1)).toBeGreaterThanOrEqual(Math.max(...valeurs))
        expect(g.length).toBeGreaterThanOrEqual(2)
        expect(g.length).toBeLessThanOrEqual(7)
        if (entieres) expect(g.every(Number.isInteger)).toBe(true)
      }
    }
  })

  it('un petit écart reste petit : l’axe couvre au moins 10 % de la charge', () => {
    const g = graduations([100, 100.5])
    expect(g.at(-1)! - g[0]!).toBeGreaterThanOrEqual(10)
  })
})

describe('Axe des dates', () => {
  const textes = (debut: string, fin: string) => graduationsDates(debut, fin).map((g) => g.texte)

  it('courte période : des jours', () => {
    expect(textes('2026-03-10', '2026-03-10')).toEqual(['10/03'])
    expect(textes('2026-03-10', '2026-03-31')).toEqual(['10/03', '17/03', '24/03', '31/03'])
  })

  it('longue période : des débuts de mois, avec l’année', () => {
    expect(textes('2025-03-12', '2026-01-20')).toEqual(['avr. 25', 'juil. 25', 'oct. 25', 'janv. 26'])
  })

  it('au plus 4 repères, tous dans la période', () => {
    for (const fin of ['2026-01-02', '2026-03-31', '2026-04-15', '2027-06-30', '2031-02-10', '2045-12-31']) {
      const g = graduationsDates('2026-01-01', fin)
      expect(g.length).toBeGreaterThanOrEqual(1)
      expect(g.length).toBeLessThanOrEqual(4)
      expect(g.every(({ date }) => date >= '2026-01-01' && date <= fin)).toBe(true)
    }
  })
})

it('4 semaines entre deux séances : normal. Un jour de plus : une pause', () => {
  expect(pauseEntre('2026-01-01', '2026-01-29')).toBe(0)
  expect(pauseEntre('2026-01-01', '2026-01-30')).toBe(29)
})

it('au toucher, choisit le point le plus proche ; le même jour, la dernière séance', () => {
  expect(plusProche([0, 50, 100], 70)).toBe(1)
  expect(plusProche([0, 50, 50], 300)).toBe(2)
  expect(plusProche([10], 0)).toBe(0)
})
