import { describe, expect, it } from 'vitest'
import { avancerDeJours } from '../calculs/dates'
import { dashDuJour, etapeDe } from './dash'

const LUNDI = '2026-02-02'
const SEMAINE = [{ nom: 'Lundi dos' }, { nom: 'Jeudi bras' }]
const LIBRE = [{ nom: 'Haut du corps' }]
/** Des séances terminées, la plus récente il y a `ecart` jours. */
const faites = (nombre: number, ecart: number, jour = LUNDI) =>
  Array.from({ length: nombre }, (_, i) => ({ date: avancerDeJours(jour, -ecart - i * 2), terminee: true }))
const dash = (nombre: number, ecart: number, plus: Partial<Parameters<typeof dashDuJour>[0]> = {}) =>
  dashDuJour({ seances: faites(nombre, ecart), modeles: SEMAINE, aujourdhui: LUNDI, ...plus })

describe('Dash', () => {
  it.each([
    [0, 'echauffement'],
    [5, 'echauffement'],
    [6, 'piste'],
    [23, 'piste'],
    [24, 'competition'],
    [60, 'podium'],
    [500, 'podium'],
  ])('après %i séances : %s', (nombre, etape) => {
    expect(etapeDe(nombre).nom).toBe(etape)
  })

  it('un jour prévu : sa scène du moment, et une taquinerie différente chaque jour', () => {
    const jours = [0, 1, 2, 3].map((n) =>
      dashDuJour({ seances: faites(8, 3), modeles: LIBRE, aujourdhui: avancerDeJours(LUNDI, n) }),
    )
    expect(jours.every((j) => j.scene === 'piste')).toBe(true)
    expect(new Set(jours.map((j) => j.phrase)).size).toBe(4)
    expect(jours.map((j) => j.phrase)).toContain("La tortue s'est entraînée aujourd'hui. Je dis ça, je dis rien.")
  })

  it('dort un jour sans séance prévue, ou le lendemain si aucun jour n’est nommé', () => {
    const mardi = avancerDeJours(LUNDI, 1)
    expect(dash(8, 3, { aujourdhui: mardi }).scene).toBe('repos')
    expect(dash(8, 1, { modeles: LIBRE }).scene).toBe('repos')
    expect(dash(8, 1).scene).toBe('piste')
  })

  it('s’étire quand la séance du jour est faite', () => {
    expect(dash(8, 0).scene).toBe('etirement')
  })

  it('s’étire après une séance, sauf quand il change d’étape', () => {
    expect(dash(7, 0, { vientDeFinir: true }).scene).toBe('etirement')
    expect(dash(6, 0, { vientDeFinir: true })).toEqual({ scene: 'piste', phrase: 'Dash passe à la piste.' })
    expect(dash(1, 0, { vientDeFinir: true }).scene).toBe('etirement')
  })

  it('ne taquine ni après une longue pause, ni après un abandon', () => {
    expect(dash(8, 15).phrase).toBe('Content de te revoir. On reprend en douceur.')
    expect(dash(8, 3, { muet: true })).toEqual({ scene: 'piste' })
  })

  it('une séance en cours ne compte pas encore', () => {
    const seances = [...faites(5, 2), { date: LUNDI, terminee: false }]
    expect(dash(0, 0, { seances }).scene).toBe('echauffement')
  })
})
