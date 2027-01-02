import { describe, expect, it } from 'vitest'
import { exercice } from '../fictif'
import { exercicesProches, musclePrecis } from './proches'

const ex = (nom: string, groupe: string) => exercice({ id: nom, nom, groupe })
const noms = (...args: Parameters<typeof exercicesProches>) => exercicesProches(...args).map((e) => e.nom)

describe('Exercices proposés pour en remplacer un autre', () => {
  it('même mouvement, puis même muscle ; à égalité, les miens d’abord', () => {
    const miens = [ex('Pull-over', 'dos'), ex('Tirage vertical large', 'dos'), ex('Pompes', 'pectoraux')]
    const autres = [ex('Tractions assistées', 'dos'), ex('Superman', 'dos'), ex('Curl barre', 'biceps')]
    expect(noms(ex('Tractions', 'dos'), miens, autres, [])).toEqual([
      'Tirage vertical large',
      'Tractions assistées',
      'Pull-over',
      // Même famille, mais le bas du dos ne remplace pas un tirage.
    ])
  })

  it('jamais lui-même, ni ceux déjà dans la séance, et pas plus que demandé', () => {
    const squat = ex('Squat', 'quadriceps')
    const miens = [squat, ex('Front squat', 'quadriceps'), ex('Hack squat', 'quadriceps'), ex('Presse', 'quadriceps')]
    expect(noms(squat, miens, [], ['Front squat'])).toEqual(['Hack squat', 'Presse'])
    expect(noms(squat, miens, [], [], 1)).toEqual(['Front squat'])
  })

  it('un muscle trop large est précisé grâce à la bibliothèque', () => {
    expect(musclePrecis(ex('Curl barre', 'bras'))).toBe('biceps')
    expect(musclePrecis(ex('Exercice maison', 'Bras'))).toBe('bras')
    // Sans cela, une extension pour les triceps serait proposée à la place d'un curl.
    expect(noms(ex('Curl barre', 'bras'), [ex('Barre au front', 'bras')], [ex('Curl marteau', 'biceps')], [])).toEqual([
      'Curl marteau',
    ])
  })

  it('un saut se remplace par un saut', () => {
    const autres = [ex('Leg extension', 'quadriceps'), ex('Saut sur caisse', 'quadriceps')]
    expect(noms(ex('Bond en avant', 'jambes'), [], autres, [])).toEqual(['Saut sur caisse'])
  })

  it('sans muscle connu, rien n’est proposé au hasard', () => {
    expect(noms(ex('Exercice maison', ''), [ex('Autre', '')], [ex('Curl barre', 'biceps')], [])).toEqual([])
  })
})
