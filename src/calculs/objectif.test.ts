import { describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import { atteint, etatObjectif, texteObjectif } from './objectif'

const [A, B] = ['2026-01-06', '2026-02-03']
const seances = [seance(A), seance(B)]
// « 5 kg » s'écrit avec une espace insécable étroite ou large selon le système.
const lisible = (texte: string) => texte.replace(/\s/g, ' ')

describe('Objectif d’un exercice', () => {
  it('compare la meilleure charge faite pour au moins autant de reps', () => {
    const series = [serie(A, { charge: 80, reps: 5 }), serie(B, { charge: 95, reps: 6 }), serie(B, { charge: 105, reps: 2 })]
    const etat = etatObjectif(exercice(), { charge: 100, quantite: 5 }, seances, series)
    expect(etat).toMatchObject({ atteintLe: null, actuel: 95, part: 0.95 })
    expect(lisible(etat.texte)).toBe('Pour 5 reps, tu en es à 95 kg : encore 5 kg.')
  })

  it('garde la première date où il a été atteint', () => {
    const series = [serie(A, { charge: 60, reps: 5 }), serie(B, { charge: 100, reps: 5 })]
    expect(etatObjectif(exercice(), { charge: 60, quantite: 5 }, seances, series).atteintLe).toBe(A)
    expect(etatObjectif(exercice(), { charge: 100, quantite: 5 }, seances, series)).toMatchObject({ atteintLe: B, part: 1 })
  })

  it('dit simplement que rien n’est encore fait', () => {
    expect(etatObjectif(exercice(), { charge: 60, quantite: 5 }, seances, [])).toMatchObject({ part: null, texte: 'Pas encore fait.' })
    const series = [serie(A, { charge: 60, reps: 3 })]
    expect(etatObjectif(exercice(), { charge: 60, quantite: 5 }, seances, series).texte).toBe('Pas encore de série de 5 reps ou plus.')
  })

  it('compte les reps sans charge, et les secondes', () => {
    const traction = exercice({ typeCharge: 'poids-du-corps' })
    const etat = etatObjectif(traction, { charge: 0, quantite: 15 }, seances, [serie(A, { reps: 12 })])
    expect(etat).toMatchObject({ actuel: 12, part: 0.8, texte: 'Tu en es à 12 reps : encore 3 reps.' })
    const gainage = exercice({ typeCharge: 'sans-charge', mesure: 'secondes' })
    expect(etatObjectif(gainage, { quantite: 60 }, seances, [serie(A, { secondes: 45 })]).texte).toBe('Tu en es à 45 s : encore 15 s.')
  })

  it('exercice assisté : moins d’aide = mieux', () => {
    const assiste = exercice({ typeCharge: 'assiste' })
    const etat = etatObjectif(assiste, { charge: 5, quantite: 5 }, seances, [serie(A, { charge: 12, reps: 5 })])
    expect(etat).toMatchObject({ atteintLe: null, actuel: 12, part: null })
    expect(lisible(etat.texte)).toBe("Pour 5 reps, tu en es à 12 kg d'aide : encore 7 kg à enlever.")
    expect(atteint({ ...assiste, objectif: { charge: 5, quantite: 5 } }, serie(B, { charge: 0, reps: 5 }))).toBe(true)
  })

  it('un échauffement n’atteint rien, et sans objectif non plus', () => {
    const vise = exercice({ objectif: { charge: 60, quantite: 5 } })
    expect(atteint(vise, serie(A, { charge: 60, reps: 5, echauffement: true }))).toBe(false)
    expect(atteint(exercice(), serie(A, { charge: 60, reps: 5 }))).toBe(false)
  })

  it('s’écrit comme une série', () => {
    expect(lisible(texteObjectif(exercice(), { charge: 100, quantite: 5 }))).toBe('100 kg x 5')
    expect(texteObjectif(exercice({ typeCharge: 'poids-du-corps' }), { charge: 0, quantite: 15 })).toBe('15 reps')
  })
})
