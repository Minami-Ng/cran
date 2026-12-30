import { describe, expect, it } from 'vitest'
import { seance } from '../fictif'
import { sauvegardeConseillee } from './rappel'

const le = (jour: number, heure = 12) => new Date(2026, 0, jour, heure).getTime()
const seances = (...creations: number[]) => creations.map((creeLe, i) => seance(`2026-01-0${i + 1}`, { creeLe }))

describe('Rappel de sauvegarde', () => {
  it('jamais sauvegardé : 14 jours après la première séance notée', () => {
    expect(sauvegardeConseillee(seances(le(1), le(10)), null, le(14))).toBe(false)
    expect(sauvegardeConseillee(seances(le(1), le(10)), null, le(15, 8))).toBe(true)
  })

  it('déjà sauvegardé : 14 jours après, s’il y a une séance de plus', () => {
    expect(sauvegardeConseillee(seances(le(1), le(8)), le(5), le(18))).toBe(false)
    expect(sauvegardeConseillee(seances(le(1), le(8)), le(5), le(19))).toBe(true)
    expect(sauvegardeConseillee(seances(le(1)), le(5), le(31))).toBe(false)
  })

  it('app vide, ou historique importé seulement : rien', () => {
    expect(sauvegardeConseillee([], null, le(31))).toBe(false)
    expect(sauvegardeConseillee([seance('2020-01-01')], null, le(31))).toBe(false)
  })
})
