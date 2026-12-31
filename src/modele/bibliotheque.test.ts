import { describe, expect, it } from 'vitest'
import { simplifier } from '../calculs/texte'
import { exercice } from '../fictif'
import { BIBLIOTHEQUE, horsDeMaListe } from './bibliotheque'
import { GROUPES, NOMS_FAMILLES, dansFamille, groupesDe } from './groupes'

describe('Bibliothèque de base', () => {
  it('chaque exercice a un nom et un identifiant uniques', () => {
    expect(new Set(BIBLIOTHEQUE.map((e) => e.id)).size).toBe(BIBLIOTHEQUE.length)
    expect(new Set(BIBLIOTHEQUE.map((e) => simplifier(e.nom))).size).toBe(BIBLIOTHEQUE.length)
  })
  it('un autre nom ne désigne qu’un seul exercice', () => {
    const noms = BIBLIOTHEQUE.flatMap((e) => [e.nom, ...e.alias].map(simplifier))
    expect(noms.filter((n, i) => noms.indexOf(n) !== i)).toEqual([])
  })
  it('n’utilise que des muscles proposés, et couvre chaque famille', () => {
    expect(BIBLIOTHEQUE.flatMap(groupesDe).filter((g) => !GROUPES.includes(g))).toEqual([])
    for (const famille of NOMS_FAMILLES) {
      expect(BIBLIOTHEQUE.filter((e) => dansFamille(e, famille)).length).toBeGreaterThan(5)
    }
  })
  it('cache ce qu’on a déjà, sous un autre nom ou renommé', () => {
    const noms = (miens: Parameters<typeof horsDeMaListe>[0]) => horsDeMaListe(miens).map((e) => e.nom)
    expect(noms([])).toContain('Pompes')
    expect(noms([exercice({ nom: 'PUSH-UP' })])).not.toContain('Pompes')
    expect(noms([exercice({ id: 'bib-pompes', nom: 'Mes pompes à moi' })])).not.toContain('Pompes')
  })
})
