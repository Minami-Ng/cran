import { describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import type { Serie } from '../modele/types'
import { gainEntre, progresDeLaSeance } from './bilan'

const [AVANT, JOUR] = ['2026-01-06', '2026-01-08']
const series = (date: string, valeurs: Partial<Serie>[]) => valeurs.map((v) => serie(date, v))
const gain = (e: ReturnType<typeof exercice>, avant: Partial<Serie>[], apres: Partial<Serie>[]) =>
  gainEntre(e, series(AVANT, avant), series(JOUR, apres))

describe('Mieux que la dernière fois', () => {
  const barre = exercice()

  it('plus lourd, même avec moins de reps', () =>
    expect(gain(barre, [{ charge: 50, reps: 8 }], [{ charge: 52.5, reps: 5 }])).toBe('+2,5 kg'))
  it('même charge, plus de reps', () =>
    expect(gain(barre, [{ charge: 50, reps: 5 }, { charge: 50, reps: 4 }], [{ charge: 50, reps: 5 }, { charge: 50, reps: 5 }])).toBe('+1 rep'))
  it('moins lourd : rien n’est annoncé, même avec plus de reps', () =>
    expect(gain(barre, [{ charge: 50, reps: 5 }], [{ charge: 45, reps: 12 }])).toBeNull())
  it('identique : rien', () => expect(gain(barre, [{ charge: 50, reps: 5 }], [{ charge: 50, reps: 5 }])).toBeNull())
  it('assisté : moins d’aide est un progrès, plus d’aide non', () => {
    const assiste = exercice({ typeCharge: 'assiste' })
    expect(gain(assiste, [{ charge: 20, reps: 5 }], [{ charge: 15, reps: 5 }])).toBe("5 kg d'aide en moins")
    expect(gain(assiste, [{ charge: 15, reps: 5 }], [{ charge: 20, reps: 5 }])).toBeNull()
  })
  it('sans charge, en secondes', () =>
    expect(gain(exercice({ typeCharge: 'sans-charge', mesure: 'secondes' }), [{ secondes: 30 }], [{ secondes: 45 }])).toBe('+15 s'))
  it('noter chaque côté ne double pas les reps', () => {
    const unCote = exercice({ parCote: true })
    const separe = [{ charge: 10, reps: 8, cote: 'gauche' as const }, { charge: 10, reps: 8, cote: 'droite' as const }]
    expect(gain(unCote, [{ charge: 10, reps: 8 }], separe)).toBeNull()
  })

  it('une séance : seulement les exercices déjà faits et mieux réussis', () => {
    const autre = exercice({ id: 'autre' })
    const jour = seance(JOUR, {
      exercices: ['exo', 'autre'].map((exerciceId) => ({ exerciceId, series: 1, cibleMin: 5, cibleMax: 5 })),
    })
    const toutes = [
      serie(AVANT, { charge: 50, reps: 5 }),
      serie(JOUR, { charge: 55, reps: 5 }),
      serie(JOUR, { exerciceId: 'autre', charge: 20, reps: 5 }), // première fois : rien à comparer
    ]
    const etat = { exercices: new Map([barre, autre].map((e) => [e.id, e])), seances: [seance(AVANT), jour], series: toutes }
    expect(progresDeLaSeance(etat, jour)).toEqual([{ exercice: barre, gain: '+5 kg' }])
  })
})
