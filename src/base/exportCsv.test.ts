import { describe, expect, it } from 'vitest'
import { exercice, seance, serie } from '../fictif'
import { versCsv } from './exportCsv'

const J = '2026-01-06'
/** Une ligne du fichier, sous forme d'objet : { date: '2026-01-06', ... }. */
function lire(csv: string) {
  const [entete, ...lignes] = csv.replace('\uFEFF', '').trimEnd().split('\r\n')
  const colonnes = entete!.split(';')
  return lignes.map((l) => Object.fromEntries(l.split(';').map((v, i) => [colonnes[i], v])))
}

describe('Export CSV', () => {
  const exercices = [
    exercice({ nom: 'Squat' }),
    exercice({ id: 'traction', nom: 'Traction', typeCharge: 'poids-du-corps', groupe: 'dos' }),
    exercice({ id: 'fente', nom: 'Fente', typeCharge: 'halteres', parCote: true }),
  ]

  it('une ligne par série, dans l’ordre des dates, avec virgule décimale', () => {
    const lignes = lire(
      versCsv({
        exercices,
        seances: [seance('2026-01-08', { nom: 'Dos' }), seance(J, { nom: 'Jambes' })],
        series: [
          serie(J, { charge: 40, reps: 5, ordre: 1, echauffement: true }),
          serie(J, { charge: 61.25, reps: 6, ordre: 2 }),
          serie('2026-01-08', { exerciceId: 'traction', charge: 10, reps: 8, ordre: 1 }),
        ],
        pesees: [{ date: J, valeur: 70 }],
      }),
    )
    expect(lignes).toHaveLength(3)
    expect(lignes[0]).toMatchObject({ echauffement: 'oui', serie: '', '1rm_estime_kg': '' })
    expect(lignes[1]).toMatchObject({
      date: J,
      seance: 'Jambes',
      exercice: 'Squat',
      type_charge: 'Barre',
      serie: '1',
      charge_kg: '61,25',
      reps: '6',
      secondes: '',
      poids_du_corps_kg: '',
      '1rm_estime_kg': '73,5',
    })
    // Exemple de CLAUDE.md : traction +10 kg x 8, à 70 kg.
    expect(lignes[2]).toMatchObject({ groupe: 'dos', poids_du_corps_kg: '70', '1rm_estime_kg': '101,33' })
  })

  it('gauche et droite portent le même numéro de série', () => {
    const cotes = ['gauche', 'droite', 'gauche'] as const
    const series = cotes.map((cote, i) => serie(J, { exerciceId: 'fente', cote, charge: 10, reps: 8, ordre: i + 1 }))
    const lignes = lire(versCsv({ exercices, seances: [seance(J)], series, pesees: [] }))
    expect(lignes.map((l) => [l.serie, l.cote])).toEqual([['1', 'gauche'], ['1', 'droite'], ['2', 'gauche']])
  })

  it('donne les heures et la durée de la séance, vides si elles sont inconnues', () => {
    const seances = [seance(J, { heureDebut: '18:05', heureFin: '19:12' }), seance('2026-01-08')]
    const lignes = lire(versCsv({ exercices, seances, series: [serie(J, { reps: 5 }), serie('2026-01-08', { reps: 5 })], pesees: [] }))
    expect(lignes.map((l) => [l.heure_debut, l.heure_fin, l.duree_min])).toEqual([['18:05', '19:12', '67'], ['', '', '']])
  })

  it('protège les notes qui contiennent un point-virgule, un guillemet ou un retour à la ligne', () => {
    const csv = versCsv({
      exercices,
      seances: [seance(J, { note: 'Fatigué ;\nmais "bien"' })],
      series: [serie(J, { reps: 5 })],
      pesees: [],
    })
    expect(csv).toContain(';"Fatigué ;\nmais ""bien""";')
    expect(csv.startsWith('\uFEFFdate;')).toBe(true)
  })
})
