import { describe, expect, it } from 'vitest'
import { seance } from '../fictif'
import type { ModeleSeance } from '../modele/types'
import { semaineEnCours, seancesAuChoix, seancesDuJour, semaineOrganisee, texteProchaine } from './duJour'

const modele = (nom: string, modif: Partial<ModeleSeance> = {}): ModeleSeance => ({ id: nom, nom, exercices: [], ...modif })
// Le 8 janvier 2026 est un jeudi.
const JEUDI = '2026-01-08'

describe('Jour d’une séance', () => {
  it('choisi dans l’app, sinon lu au début du nom', () => {
    const modeles = [
      modele('Lundi dos'),
      modele('lundi, variante'),
      modele('Jeudi bras'),
      modele('Lundis libres'),
      modele('Dos du lundi'),
      modele('Haut du corps', { jour: 'lundi' }),
      modele('Vendredi course', { jour: 'jeudi' }),
      modele('Lundi repos', { jour: null }),
    ]
    const noms = (date: string) => seancesDuJour(modeles, date).map((s) => s.nom)
    expect(noms('2026-01-05')).toEqual(['Lundi dos', 'lundi, variante', 'Haut du corps']) // un lundi
    expect(noms('2026-01-09')).toEqual([])
    expect(noms('2026-01-08')).toEqual(['Jeudi bras', 'Vendredi course'])
    expect([semaineOrganisee([modele('Jambes')]), semaineOrganisee(modeles)]).toEqual([false, true])
  })
})

describe('Séance proposée', () => {
  const modeles = [
    modele('Dos', { jour: 'jeudi' }),
    modele('Bras', { jour: 'jeudi' }),
    modele('Jambes', { jour: 'lundi' }),
    modele('Gainage', { jour: 'dimanche' }),
    modele('Vacances'),
  ]
  const seances = [
    seance('2026-01-01', { modeleId: 'Dos' }),
    seance('2026-01-07', { modeleId: 'Jambes' }),
    seance('2025-06-02', { nom: 'Vacances' }), // ancienne séance, reconnue à son nom
    seance('2026-01-08', { modeleId: 'Bras', terminee: false }),
  ]
  const noms = (...args: Parameters<typeof seancesAuChoix>) => seancesAuChoix(...args).map((s) => s.modele.nom)

  it('la plus proche d’abord ; le même jour, celle qui attend depuis le plus longtemps', () => {
    const choix = seancesAuChoix(modeles, seances, JEUDI)
    expect(choix.map((s) => [s.modele.nom, s.dans, s.detail])).toEqual([
      ['Bras', 0, 'Jeudi · pas encore faite'],
      ['Dos', 0, 'Jeudi · faite il y a 7 jours'],
      ['Gainage', 3, 'Dimanche · pas encore faite'],
      ['Jambes', 4, 'Lundi · faite hier'],
      ['Vacances', null, 'Faite le 02/06/25'],
    ])
    const ensuite = [...seances, seance('2026-01-08', { modeleId: 'Bras' })]
    expect(noms(modeles, ensuite, '2026-01-15')[0]).toBe('Dos')
  })

  it('une fois la séance du jour faite, celles du même jour passent à la semaine prochaine', () => {
    expect(noms(modeles, seances, JEUDI, true)).toEqual(['Gainage', 'Jambes', 'Bras', 'Dos', 'Vacances'])
  })

  it('dit quand aura lieu la prochaine', () => {
    expect([1, 3, 7].map((n) => texteProchaine(n, JEUDI))).toEqual(['Demain', 'Dimanche, dans 3 jours', 'Jeudi, dans 7 jours'])
  })

  it('semaine en cours : fait, prévu, et rien pour un jour sauté', () => {
    const etats = (aujourdhui: string) => semaineEnCours(modeles, seances, aujourdhui).map((j) => j.etat)
    expect(etats(JEUDI)).toEqual([null, null, 'fait', 'prevu', null, null, 'prevu'])
    expect(etats('2026-01-11')).toEqual([null, null, 'fait', null, null, null, 'prevu'])
    expect(semaineEnCours(modeles, seances, JEUDI).filter((j) => j.aujourdhui).map((j) => j.date)).toEqual([JEUDI])
  })
})
