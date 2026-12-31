import { describe, expect, it } from 'vitest'
import { exercice, serie } from '../fictif'
import type { ExerciceDeSeance } from '../modele/types'
import { aRefaire, reperes } from './deroulement'
import { aDemander, attribuer, retirer, substituer } from './passee'

const J = '2026-01-06'
const prevu = (exerciceId: string, plus: Partial<ExerciceDeSeance> = {}): ExerciceDeSeance => ({
  exerciceId, series: 3, cibleMin: 5, cibleMax: 5, ...plus,
})
const ids = (liste: ExerciceDeSeance[]) => liste.map((e) => e.exerciceId)
const barre = exercice({ id: 'barre', nom: 'Barre' })
const autreBarre = exercice({ id: 'autre', nom: 'Autre barre' })
const halteres = exercice({ id: 'halteres', nom: 'Haltères', typeCharge: 'halteres' })
const pompes = exercice({ id: 'pompes', nom: 'Pompes', typeCharge: 'sans-charge' })
const gainage = exercice({ id: 'gainage', nom: 'Gainage', typeCharge: 'sans-charge', mesure: 'secondes' })

describe('Retirer un exercice d’une séance passée', () => {
  it('un superset défait ne s’accroche pas à l’exercice suivant', () => {
    const liste = [prevu('a1', { enchaineAvecSuivant: true }), prevu('a2'), prevu('b')]
    expect(reperes(retirer(liste, 'a2'))).toEqual(['A', 'B'])
    expect(ids(retirer(liste, 'a1'))).toEqual(['a2', 'b'])
    expect(retirer(liste, 'inconnu')).toEqual(liste)
  })

  it('exercice remplacé en cours de route : celui qui reste retrouve sa place et ses séries', () => {
    const liste = [prevu('a', { passe: true, remplacePar: 'x' }), prevu('x', { series: 2 })]
    expect(aRefaire(retirer(liste, 'x'))).toMatchObject([{ exerciceId: 'a', series: 3 }])
    expect(aRefaire(retirer(liste, 'a'))).toMatchObject([{ exerciceId: 'x', series: 3 }])
    // Remplacé deux fois de suite, et on retire celui du milieu.
    const deuxFois = [
      prevu('a', { passe: true, remplacePar: 'x' }),
      prevu('x', { series: 2, passe: true, remplacePar: 'y' }),
      prevu('y', { series: 1 }),
    ]
    expect(aRefaire(retirer(deuxFois, 'x'))).toMatchObject([{ exerciceId: 'y', series: 3 }])
  })
})

describe('Remplacer un exercice d’une séance passée', () => {
  it('garde le rang et la cible, sans doublon', () => {
    const liste = [prevu('b'), prevu('barre', { cibleMax: 8 }), prevu('autre')]
    const nouvelle = substituer(liste, barre, autreBarre)
    expect(ids(nouvelle)).toEqual(['b', 'autre'])
    expect(nouvelle[1]).toMatchObject({ series: 3, cibleMin: 5, cibleMax: 8 })
    // Ancienne séance dont la liste était incomplète.
    expect(ids(substituer([prevu('b')], barre, autreBarre))).toEqual(['b', 'autre'])
  })

  it('suit les remplacements faits pendant la séance', () => {
    const liste = [prevu('a', { passe: true, remplacePar: 'barre' }), prevu('barre', { series: 2 })]
    expect(aRefaire(substituer(liste, barre, autreBarre))).toMatchObject([{ exerciceId: 'autre', series: 3 }])
  })

  it('demande seulement ce qui ne peut pas être gardé', () => {
    expect(aDemander(barre, autreBarre)).toBe('rien')
    expect(aDemander(barre, halteres)).toBe('charge')
    expect(aDemander(barre, pompes)).toBe('rien')
    expect(aDemander(barre, gainage)).toBe('tout')
  })

  it('garde les séries : même charge, charge demandée, ou aucune', () => {
    const series = [serie(J, { exerciceId: 'barre', charge: 40, reps: 8 }), serie(J, { exerciceId: 'barre', charge: 45, reps: 6, note: 'dur' })]
    expect(attribuer(series, barre, autreBarre, {})).toEqual(series.map((s) => ({ ...s, exerciceId: 'autre' })))
    expect(attribuer(series, barre, halteres, { charge: 18 })).toMatchObject([{ charge: 18, reps: 8 }, { charge: 18, reps: 6, note: 'dur' }])
    const sansCharge = attribuer(series, barre, pompes, {})
    expect(sansCharge.map((s) => [s.reps, 'charge' in s])).toEqual([[8, false], [6, false]])
    const enSecondes = attribuer(series, barre, gainage, { quantite: 30 })
    expect(enSecondes.map((s) => [s.secondes, 'reps' in s])).toEqual([[30, false], [30, false]])
  })

  it('une ancienne série d’échauffement ne prend pas la charge demandée', () => {
    const series = [serie(J, { charge: 20, reps: 10, echauffement: true }), serie(J, { charge: 40, reps: 8 })]
    expect(attribuer(series, barre, halteres, { charge: 18 }).map((s) => s.charge)).toEqual([undefined, 18])
  })

  it('côté par côté vers un exercice normal : une série par paire, la plus faible', () => {
    const fente = exercice({ id: 'fente', parCote: true })
    const series = [
      serie(J, { charge: 10, reps: 8, cote: 'gauche' }), serie(J, { charge: 10, reps: 7, cote: 'droite' }),
      serie(J, { charge: 10, reps: 8, cote: 'gauche' }), serie(J, { charge: 10, reps: 8, cote: 'droite' }),
    ]
    const normales = attribuer(series, fente, barre, {})
    expect(normales.map((s) => [s.reps, s.cote])).toEqual([[7, undefined], [8, undefined]])
    expect(attribuer(series, fente, { ...fente, id: 'autre' }, {})).toHaveLength(4)
  })
})
