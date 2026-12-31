import { expect, it } from 'vitest'
import type { ExercicePrevu } from '../modele/types'
import { aGarder } from './garder'

const prevu = (exerciceId: string, modif: Partial<ExercicePrevu> = {}): ExercicePrevu => ({
  exerciceId,
  series: 3,
  cibleMin: 5,
  cibleMax: 5,
  ...modif,
})
const modele = [prevu('a', { consigne: 'Dos droit', chargeDepart: 20 }), prevu('b')]

it('rien à garder si rien n’a changé, même avec un exercice passé ou une série sans match', () => {
  expect(aGarder(modele, modele)).toBeNull()
  expect(aGarder(modele, [{ ...modele[0]!, series: 4, serieAjoutee: true }, { ...modele[1]!, passe: true }])).toBeNull()
  expect(aGarder(modele, [{ ...modele[0]!, enchaineAvecSuivant: false }, modele[1]!])).toBeNull()
  expect(aGarder(modele, [])).toBeNull()
})

it('un exercice remplacé en cours de route laisse sa place dans le programme, avec toutes ses séries', () => {
  const liste = aGarder(modele, [{ ...modele[0]!, passe: true, remplacePar: 'c' }, prevu('c', { series: 1 }), modele[1]!])
  expect(liste).toMatchObject([{ exerciceId: 'c', series: 3 }, { exerciceId: 'b', series: 3 }])
})

it('garde l’ordre, les ajouts, les supersets et le nombre de séries, avec les consignes du modèle', () => {
  const { consigne: _consigne, ...sansConsigne } = modele[0]!
  const liste = aGarder(modele, [prevu('b', { enchaineAvecSuivant: true }), { ...sansConsigne, series: 4, passe: true }, prevu('c')])
  expect(liste).toEqual([
    prevu('b', { enchaineAvecSuivant: true }),
    prevu('a', { consigne: 'Dos droit', chargeDepart: 20, series: 4, enchaineAvecSuivant: undefined }),
    prevu('c', { enchaineAvecSuivant: undefined }),
  ])
})
