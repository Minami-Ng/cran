// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { BaseCran } from '../base/base'
import { dateDuJour } from '../calculs/dates'
import { DELAI_ANTI_REBOND } from '../composants/Series'
import { exercice, seance, serie } from '../fictif'

let base: BaseCran
const bouton = (nom: string | RegExp) => screen.findByRole('button', { name: nom })
const cliquer = async (nom: string | RegExp) => userEvent.click(await bouton(nom))
const [A, B] = ['2026-01-06', '2026-01-13']

// Comme dans les navigateurs récents, où cette fonction renvoie une promesse ; jsdom ne la connaît pas.
const defiler = vi.fn(async () => {})
Object.assign(Element.prototype, { scrollIntoView: defiler })

beforeEach(async () => {
  defiler.mockClear()
  base = new BaseCran()
  await base.exercices.bulkAdd([
    exercice({ nom: 'Squat' }),
    exercice({ id: 'rowing', nom: 'Rowing', groupe: 'dos', autresGroupes: ['biceps'] }),
    exercice({ id: 'pompe', nom: 'Pompes', typeCharge: 'sans-charge' }),
  ])
  await base.seances.bulkAdd([seance(A, { nom: 'Jambes' }), seance(B, { nom: 'Mixte' })])
  await base.series.bulkAdd([
    serie(A, { id: 'a1', charge: 50, reps: 5, ordre: 1 }),
    serie(A, { id: 'a2', charge: 50, reps: 4, ordre: 2 }),
    serie(B, { id: 'b1', exerciceId: 'rowing', charge: 30, reps: 8, ordre: 1 }),
  ])
  render(<App base={base} />)
  await cliquer('Historique')
})
afterEach(async () => {
  cleanup()
  await base.delete()
})

describe('Historique', () => {
  it('liste les séances, et le filtre montre ce qui a été fait sur l’exercice', async () => {
    await screen.findByRole('heading', { name: 'Janvier 2026' })
    await bouton(/^Mixte.*Mardi 13 · 1 exercice, 1 série$/)
    await bouton(/^Jambes.*1 exercice, 2 séries$/)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filtrer les séances' }), 'Squat')
    await bouton(/^50 kg x 5, 4.*Mardi 6 · Jambes$/)
    expect(screen.queryByRole('button', { name: /Mixte/ })).toBeNull()
  })

  it('filtre par muscle, principal ou non, et par nom de séance', async () => {
    const selection = () => screen.getByRole('combobox', { name: 'Filtrer les séances' })
    await cliquer('Bras') // le rowing fait aussi travailler les biceps
    await bouton(/^Mixte/)
    expect(screen.queryByRole('button', { name: /^Jambes.*séries/ })).toBeNull()

    await userEvent.selectOptions(selection(), 'seance:Jambes')
    await bouton(/^Jambes.*séries/)
    expect(screen.queryByRole('button', { name: /^Mixte/ })).toBeNull()
    await cliquer('Dos')
    await screen.findByText('Aucune séance avec ces filtres.')
    await cliquer('Tous')
    await bouton(/^Jambes.*séries/)
  })

  it('corriger une série : enregistré tout de suite, avec annulation', async () => {
    await cliquer(/^Jambes.+/)
    await cliquer(/^Série 2/)
    await userEvent.dblClick(await bouton('Plus : Charge'))
    await waitFor(async () => expect(await base.series.get('a2')).toMatchObject({ charge: 55, reps: 4 }))
    await cliquer('Annuler')
    await waitFor(async () => expect(await base.series.get('a2')).toMatchObject({ charge: 50, reps: 4 }))
  })

  it('supprimer une série demande un second appui, et un rebond du doigt ne compte pas', async () => {
    await cliquer(/^Jambes.+/)
    await cliquer(/^Série 2/)
    await userEvent.dblClick(await bouton('Supprimer la série'))
    const confirmer = await bouton('Oui, supprimer')
    await new Promise((ok) => setTimeout(ok, DELAI_ANTI_REBOND))
    expect(await base.series.count()).toBe(3)
    await userEvent.click(confirmer)
    await waitFor(async () => expect(await base.series.count()).toBe(2))
    await screen.findByText('Série supprimée')
  })

  it('une ancienne série d’échauffement peut redevenir une série normale', async () => {
    await base.series.update('a1', { echauffement: true })
    await cliquer(/^Jambes.+/)
    await cliquer(/^Échauffement.*50 kg x 5/)
    await cliquer('Échauffement')
    await waitFor(async () => expect((await base.series.get('a1'))!.echauffement).toBe(false))
    expect((await bouton('Échauffement')).getAttribute('aria-pressed')).toBe('false')
  })

  it('ajouter une série oubliée, puis un exercice oublié', async () => {
    await cliquer(/^Jambes.+/)
    await cliquer('Ajouter une série : Squat')
    await cliquer('Valider la série')
    await waitFor(async () => expect(await base.series.where('exerciceId').equals('exo').count()).toBe(3))

    await cliquer('Ajouter un exercice oublié')
    await cliquer('Pompes')
    await cliquer('Moins : Reps')
    await new Promise((ok) => setTimeout(ok, DELAI_ANTI_REBOND))
    await cliquer('Valider la série')
    await screen.findByText('Pompes : série ajoutée')
    expect(await base.series.where('exerciceId').equals('pompe').toArray()).toMatchObject([{ seanceId: A, reps: 7, ordre: 4 }])
    expect((await base.seances.get(A))!.exercices.map((e) => e.exerciceId)).toContain('pompe')
  })

  it('côtés notés séparément : après la gauche, on enchaîne sur la droite', async () => {
    await base.exercices.add(exercice({ id: 'fente', nom: 'Fente', typeCharge: 'halteres', parCote: true }))
    await base.series.bulkAdd([
      serie(A, { exerciceId: 'fente', charge: 10, reps: 8, cote: 'gauche', ordre: 3 }),
      serie(A, { exerciceId: 'fente', charge: 10, reps: 8, cote: 'droite', ordre: 4 }),
    ])
    await cliquer(/^Jambes.+/)
    await cliquer('Ajouter une série : Fente')
    await userEvent.dblClick(await bouton('Valider la série, gauche'))
    const droite = await bouton('Valider la série, droite')
    await new Promise((ok) => setTimeout(ok, DELAI_ANTI_REBOND))
    await userEvent.click(droite)
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Valider la série/ })).toBeNull())
    const fentes = await base.series.where('exerciceId').equals('fente').sortBy('ordre')
    expect(fentes.map((s) => s.cote)).toEqual(['gauche', 'droite', 'gauche', 'droite'])
  })

  it('changer la date, sauf pour une date future', async () => {
    await cliquer(/^Jambes.+/)
    const date = await screen.findByLabelText('Date')
    fireEvent.change(date, { target: { value: '2025-12-30' } })
    await waitFor(async () => expect((await base.seances.get(A))!.date).toBe('2025-12-30'))
    fireEvent.change(date, { target: { value: '2099-01-01' } })
    await screen.findByText("Cette date n'est pas encore passée.")
    expect((await base.seances.get(A))!.date).toBe('2025-12-30')
    await cliquer('Fermer')
    await screen.findByRole('heading', { name: 'Décembre 2025' })
  })

  it('noter ou corriger les heures donne la durée', async () => {
    await cliquer(/^Jambes.+/)
    fireEvent.change(await screen.findByLabelText('Arrivée'), { target: { value: '18:05' } })
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '19:12' } })
    await screen.findByText(/Mardi 6 janvier 2026 · 1 h 07/)
    await cliquer('Fermer')
    await bouton(/^Jambes.*1 exercice, 2 séries · 1 h 07$/)
  })

  it('supprimer une séance : confirmation, puis ses séries partent aussi', async () => {
    await cliquer(/^Jambes.+/)
    await cliquer('Supprimer cette séance')
    await screen.findByText(/Supprimer cette séance et ses 2 séries/)
    expect(defiler).toHaveBeenCalled()
    expect(await base.seances.count()).toBe(2)
    await cliquer('Oui, supprimer la séance')
    await bouton(/^Mixte/)
    expect(screen.queryByRole('button', { name: /^Jambes/ })).toBeNull()
    expect((await base.series.toArray()).map((s) => s.id)).toEqual(['b1'])
  })
})

it('une séance oubliée la veille se signale et se termine depuis l’écran Séance', async () => {
  await base.seances.add(seance('2026-01-20', { nom: 'Oubliée', terminee: false, exercices: [{ exerciceId: 'exo', series: 3, cibleMin: 5, cibleMax: 5 }] }))
  await base.series.add(serie('2026-01-20', { charge: 50, reps: 5 }))
  await cliquer('Séance')
  await screen.findByText(/^Séance commencée le 20\/01/)
  await cliquer('Terminer')
  await cliquer('Enregistrer la séance')
  await screen.findByText('Séance enregistrée.')
  expect(dateDuJour()).not.toBe('2026-01-20')
})
