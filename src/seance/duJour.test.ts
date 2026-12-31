import { expect, it } from 'vitest'
import { seancesDuJour } from './duJour'

const SEANCES = ['Lundi dos', 'lundi, variante', 'Jeudi bras', 'Lundis libres', 'Dos du lundi'].map((nom) => ({ nom }))
const noms = (date: string) => seancesDuJour(SEANCES, date).map((s) => s.nom)

it('propose les séances dont le nom commence par le jour', () => {
  expect(noms('2026-01-05')).toEqual(['Lundi dos', 'lundi, variante']) // un lundi
  expect(noms('2026-01-08')).toEqual(['Jeudi bras'])
  expect(noms('2026-01-09')).toEqual([])
})
