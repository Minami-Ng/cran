import { describe, expect, it } from 'vitest'
import { exercice } from '../fictif'
import { chercher } from './recherche'

const liste = [
  exercice({ id: '1', nom: 'Développé couché haltères', groupe: 'pectoraux' }),
  exercice({ id: '2', nom: 'Curl haltères', alias: ['biceps'], groupe: 'bras' }),
  exercice({ id: '3', nom: 'Mollets assis', groupe: 'mollets' }),
  exercice({ id: '4', nom: 'Squat', groupe: 'Jambes' }),
  exercice({ id: '5', nom: 'Exercice maison', groupe: '' }),
]
const ids = (...args: Parameters<typeof chercher>) => chercher(...args).map((e) => e.id)

describe('Recherche d’exercices', () => {
  it('sans recherche : tout, trié par nom', () => expect(ids(liste, '')).toEqual(['2', '1', '5', '3', '4']))
  it('sans accents, mots dans n’importe quel ordre', () => expect(ids(liste, 'haltere  DEVELOPPE')).toEqual(['1']))
  it('trouve par un autre nom', () => expect(ids(liste, 'bicep')).toEqual(['2']))
  it('la famille « jambes » comprend les mollets', () => expect(ids(liste, '', 'jambes')).toEqual(['3', '4']))
  it('filtre et recherche se combinent', () => expect(ids(liste, 'squat', 'bras')).toEqual([]))
})
