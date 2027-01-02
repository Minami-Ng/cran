import { describe, expect, it } from 'vitest'
import { exercice } from '../fictif'
import { BIBLIOTHEQUE } from './bibliotheque'
import { GROUPES } from './groupes'
import { MUSCLES_SUIVIS, estPrecis, estUnSaut, musclesDe } from './muscles'

const muscles = (nom: string, groupe: string, autresGroupes?: string[]) => musclesDe(exercice({ nom, groupe, autresGroupes }))

describe('Muscles d’un exercice', () => {
  it.each([
    ['connu de la bibliothèque', 'Curl haltères', 'bras', ['biceps']],
    ['ses muscles secondaires aussi', 'Développé couché haltères', 'pectoraux', ['pectoraux', 'triceps', 'épaules']],
    ['même si la famille change', 'Soulevé de terre', 'jambes', ['bas du dos', 'fessiers', 'ischios']],
    ['reconnu à son mouvement', 'Squat du dimanche', 'jambes', ['quadriceps', 'fessiers']],
    ['tirage inconnu', 'Traction au parc', 'dos', ['haut du dos', 'biceps']],
    ['un muscle précis n’est jamais contredit', 'Squat de côté', 'adducteurs', ['adducteurs']],
    ['mot large qui suffit', 'Exercice inventé', 'tronc', ['abdos']],
    ['bas du dos d’après le nom', 'Extension lombaire inventée', 'dos', ['bas du dos']],
    ['aucun muscle indiqué', 'Curl barre', '', ['biceps']],
    ['mot inconnu', 'Soulevé de terre roumain', 'ischio-jambiers', ['ischios', 'fessiers', 'bas du dos']],
    ['impossible à deviner', 'Exercice inventé', 'jambes', ['jambes']],
  ])('%s', (_cas, nom, groupe, attendu) => {
    expect(muscles(nom, groupe)).toEqual(attendu)
  })

  it('ce qui est choisi dans l’app l’emporte, même sans autre muscle', () => {
    expect(muscles('Développé couché haltères', 'pectoraux', [])).toEqual(['pectoraux'])
    expect(muscles('Curl haltères', 'avant-bras', ['biceps'])).toEqual(['avant-bras', 'biceps'])
  })

  it('un mot trop large ou inconnu n’est pas précis', () => {
    expect(['jambes', 'bras', 'cuisses', '', 'mollets', 'tibias'].filter(estPrecis)).toEqual(['mollets', 'tibias'])
  })

  it('reconnaît un saut, même rangé dans les mollets', () => {
    expect(['Saut de cheville inventé', 'Squat sauté', 'Squat'].map((nom) => estUnSaut({ nom }))).toEqual([true, true, false])
  })

  it('tous les muscles suivis se choisissent et ont des exercices', () => {
    for (const muscle of MUSCLES_SUIVIS) {
      expect(GROUPES).toContain(muscle)
      expect(BIBLIOTHEQUE.some((e) => e.groupe === muscle)).toBe(true)
    }
  })
})
