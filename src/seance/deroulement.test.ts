import { describe, expect, it } from 'vitest'
import { exercice, serie } from '../fictif'
import type { ExerciceDeSeance } from '../modele/types'
import {
  aRefaire, ajouter, apresSerie, coteEnAttente, deplacer, exerciceSuivant, indexDeReprise, pageDe, parRang, prochainTour, remplacer, reperes, restantes,
} from './deroulement'

const J = '2026-01-06'
const prevu = (exerciceId: string, series = 2, enchaineAvecSuivant = false): ExerciceDeSeance => ({
  exerciceId, series, cibleMin: 5, cibleMax: 5, enchaineAvecSuivant,
})
const SEANCE = [prevu('a1', 2, true), prevu('a2'), prevu('b'), prevu('c')]
const ids = (liste: ExerciceDeSeance[]) => liste.map((e) => e.exerciceId)
const fait = (exerciceId: string, modif = {}) => serie(J, { exerciceId, reps: 5, ...modif })

describe('Déroulement de la séance', () => {
  it('repères : A1, A2, B, C', () => {
    expect(reperes(SEANCE)).toEqual(['A1', 'A2', 'B', 'C'])
  })

  it('exercices enchaînés : A1, A2, A1, A2, puis reste sur A2 une fois fini', () => {
    const suite: string[] = []
    const series = []
    let index = 0
    for (let i = 0; i < 4; i++) {
      series.push(fait(SEANCE[index]!.exerciceId))
      index = apresSerie(SEANCE, restantes(SEANCE, series), index)
      suite.push(SEANCE[index]!.exerciceId)
    }
    expect(suite).toEqual(['a2', 'a1', 'a2', 'a2'])
    expect(exerciceSuivant(restantes(SEANCE, series), index)).toBe(2)
  })

  it('exercice seul : reste affiché tant qu’il a des séries', () => {
    expect(apresSerie(SEANCE, [2, 2, 1, 2], 2)).toBe(2)
  })

  it('après le dernier exercice, revient à celui qui a été sauté ; null si tout est fait', () => {
    expect(exerciceSuivant([0, 1, 0, 0], 3)).toBe(1)
    expect(exerciceSuivant([0, 0, 0, 0], 3)).toBeNull()
  })

  it('un exercice passé ne compte plus, un échauffement ne compte pas comme série', () => {
    const passe = SEANCE.with(2, { ...SEANCE[2]!, passe: true })
    expect(restantes(passe, [fait('c', { echauffement: true }), fait('c')])).toEqual([2, 2, 0, 1])
  })

  it('reprise après fermeture : au bon exercice', () => {
    expect(indexDeReprise(SEANCE, [])).toBe(0)
    expect(indexDeReprise(SEANCE, [fait('a1')])).toBe(1)
    expect(indexDeReprise(SEANCE, [fait('b')])).toBe(2)
    expect(indexDeReprise(SEANCE, [fait('b'), fait('b')])).toBe(3)
    expect(indexDeReprise(SEANCE, [fait('c', { cote: 'gauche' }), ])).toBe(3)
  })
})

describe('Superset sur une seule page', () => {
  const page = pageDe(SEANCE, 1)
  const tour = (series: ReturnType<typeof fait>[], { separe = false, enPlus = false, liste = SEANCE, ou = page } = {}) =>
    prochainTour(liste, series, ou, () => separe, enPlus).map((s) => [liste[s.index]!.exerciceId, s.rang, s.cote])

  it('une page par bloc', () => {
    expect(page).toEqual({ rang: 0, debut: 0, fin: 1, nombre: 3 })
    expect(pageDe(SEANCE, 3)).toEqual({ rang: 2, debut: 3, fin: 3, nombre: 3 })
  })

  it('un tour note une série de chaque exercice, jusqu’à la fin', () => {
    expect(tour([])).toEqual([['a1', 1, null], ['a2', 1, null]])
    const complet = [fait('a1'), fait('a2'), fait('a1'), fait('a2')]
    expect(tour(complet.slice(0, 2))).toEqual([['a1', 2, null], ['a2', 2, null]])
    expect(tour(complet)).toEqual([])
    expect(tour(complet, { enPlus: true })).toEqual([['a1', 3, null], ['a2', 3, null]])
  })

  it('un exercice en retard est rattrapé seul', () => {
    expect(tour([fait('a1')])).toEqual([['a2', 1, null]])
  })

  it('un exercice passé, ou prévu avec moins de séries, laisse l’autre continuer', () => {
    expect(tour([], { liste: SEANCE.with(0, { ...SEANCE[0]!, passe: true }) })).toEqual([['a2', 1, null]])
    const inegal = SEANCE.with(1, prevu('a2', 1))
    expect(tour([fait('a1'), fait('a2')], { liste: inegal })).toEqual([['a1', 2, null]])
  })

  it('côtés séparés : la gauche, puis la droite avant le tour suivant', () => {
    const seul = pageDe(SEANCE, 2)
    expect(tour([], { separe: true, ou: seul })).toEqual([['b', 1, 'gauche']])
    expect(tour([fait('b', { cote: 'gauche' })], { ou: seul })).toEqual([['b', 1, 'droite']])
    expect(tour([fait('a1', { cote: 'gauche' }), fait('a2')])).toEqual([['a1', 1, 'droite']])
  })
})

describe('Gauche et droite séparées', () => {
  const g = fait('b', { cote: 'gauche' })
  const d = fait('b', { cote: 'droite' })

  it('une gauche et une droite forment une seule série', () => {
    expect(parRang([g, d, fait('b')]).map((r) => r.length)).toEqual([2, 1])
  })

  it('indique le côté qui reste à faire', () => {
    expect(coteEnAttente([g])).toBe('droite')
    expect(coteEnAttente([g, d])).toBeNull()
    expect(coteEnAttente([fait('b')])).toBeNull()
  })
})

describe('Modifier la séance en cours', () => {
  it('les exercices enchaînés se déplacent ensemble', () => {
    expect(ids(deplacer(SEANCE, 2, -1))).toEqual(['b', 'a1', 'a2', 'c'])
    expect(ids(deplacer(SEANCE, 0, 1))).toEqual(['b', 'a1', 'a2', 'c'])
    expect(deplacer(SEANCE, 0, -1)).toBe(SEANCE)
  })

  it('ajoute après le bloc affiché, sans casser l’enchaînement', () => {
    const liste = ajouter(SEANCE, 0, exercice({ id: 'x' }))
    expect(ids(liste)).toEqual(['a1', 'a2', 'x', 'b', 'c'])
    expect(reperes(liste)).toEqual(['A1', 'A2', 'B', 'C', 'D'])
    expect(ids(ajouter([], 0, exercice({ id: 'x' })))).toEqual(['x'])
  })

  it('remplace en gardant la cible ; garde l’ancien si des séries sont notées', () => {
    const [ancien, nouveau] = [exercice({ id: 'a1' }), exercice({ id: 'x' })]
    const simple = remplacer(SEANCE, 0, ancien, nouveau, 0)
    expect(ids(simple)).toEqual(['x', 'a2', 'b', 'c'])
    expect(reperes(simple)[1]).toBe('A2')

    // Une série faite sur deux : l'ancien sort du superset, le nouveau ne fait que la série qui reste.
    const commence = remplacer(SEANCE, 0, ancien, nouveau, 1)
    expect(ids(commence)).toEqual(['a1', 'x', 'a2', 'b', 'c'])
    expect(reperes(commence)).toEqual(['A', 'B1', 'B2', 'C', 'D'])
    expect(commence[0]).toMatchObject({ passe: true, remplacePar: 'x' })
    expect(commence[1]).toMatchObject({ series: 1, cibleMin: 5 })
  })

  it('second d’un superset remplacé en cours de route : l’ancien passe devant, le superset reste entier', () => {
    const commence = remplacer(SEANCE, 1, exercice({ id: 'a2' }), exercice({ id: 'x' }), 1)
    expect(ids(commence)).toEqual(['a2', 'a1', 'x', 'b', 'c'])
    expect(reperes(commence)).toEqual(['A', 'B1', 'B2', 'C', 'D'])
  })

  it('à refaire : le remplaçant prend toute la place, sauf si l’ancien a été repris', () => {
    const [a1, x, y] = ['a1', 'x', 'y'].map((id) => exercice({ id }))
    const commence = remplacer(SEANCE, 0, a1!, x!, 1)
    expect(aRefaire(commence).map((e) => [e.exerciceId, e.series])).toEqual([['x', 2], ['a2', 2], ['b', 2], ['c', 2]])
    expect(reperes(aRefaire(commence))).toEqual(['A1', 'A2', 'B', 'C'])
    // Remplacé deux fois de suite : le nombre du départ suit.
    expect(aRefaire(remplacer([prevu('a1', 4)], 0, a1!, x!, 1))).toMatchObject([{ exerciceId: 'x', series: 4 }])
    const deuxFois = remplacer(remplacer([prevu('a1', 4)], 0, a1!, x!, 1), 1, x!, y!, 1)
    expect(deuxFois.map((e) => [e.exerciceId, e.series])).toEqual([['a1', 4], ['x', 3], ['y', 2]])
    expect(aRefaire(deuxFois)).toMatchObject([{ exerciceId: 'y', series: 4 }])

    const repris = commence.map((e) => ({ ...e, passe: false, remplacePar: undefined }))
    expect(ids(aRefaire(repris))).toEqual(ids(repris))
  })
})
