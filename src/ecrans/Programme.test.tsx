// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { App } from '../App'
import { BaseCran } from '../base/base'
import { exercice, seance, serie } from '../fictif'

let base: BaseCran
const bouton = (nom: string | RegExp) => screen.findByRole('button', { name: nom })
const cliquer = async (nom: string | RegExp) => userEvent.click(await bouton(nom))

beforeEach(() => {
  base = new BaseCran()
})
afterEach(async () => {
  cleanup()
  await base.delete()
})

it('app vide : créer une séance et un exercice, puis noter la première série', async () => {
  render(<App base={base} />)
  await cliquer('Créer une séance')
  const nom = await screen.findByRole('textbox', { name: 'Nom' })
  await userEvent.clear(nom)
  await userEvent.type(nom, 'Bras')

  await cliquer('Ajouter un exercice')
  await userEvent.type(await screen.findByRole('searchbox'), 'Curl')
  await cliquer('Créer « Curl »')
  await cliquer('Enregistrer')

  await cliquer('Plus : Séries')
  await waitFor(async () => expect((await base.modeles.toArray())[0]).toMatchObject({ nom: 'Bras', exercices: [{ series: 4 }] }))
  await cliquer('Terminé')
  await cliquer('Bras')
  await userEvent.type(await screen.findByRole('textbox', { name: 'Charge' }), '10')
  await cliquer('Valider la série 1')
  await waitFor(async () => expect(await base.series.toArray()).toMatchObject([{ charge: 10, reps: 8 }]))
})

it('retirer un exercice d’un modèle s’annule', async () => {
  await base.exercices.add(exercice({ nom: 'Squat' }))
  await base.modeles.add({ id: 'm', nom: 'Jambes', exercices: [{ exerciceId: 'exo', series: 3, cibleMin: 5, cibleMax: 5 }] })
  render(<App base={base} />)
  await cliquer('Réglages')
  await cliquer(/^Mes séances/)
  await cliquer(/^Jambes/)
  await cliquer(/Squat/)
  await cliquer('Retirer')
  await waitFor(async () => expect((await base.modeles.get('m'))!.exercices).toHaveLength(0))
  await cliquer('Annuler')
  await waitFor(async () => expect((await base.modeles.get('m'))!.exercices).toHaveLength(1))
})

it('exercice déjà utilisé : le type de charge est bloqué et la suppression absente', async () => {
  await base.exercices.add(exercice({ nom: 'Squat' }))
  await base.seances.add(seance('2026-01-06'))
  await base.series.add(serie('2026-01-06', { charge: 50, reps: 5 }))
  render(<App base={base} />)
  await cliquer('Réglages')
  await cliquer(/^Mes exercices/)
  await cliquer('Squat')
  const type = await screen.findByRole('combobox', { name: /Type de charge/ })
  await waitFor(() => expect(type).toHaveProperty('disabled', true))
  expect(screen.queryByRole('button', { name: "Supprimer l'exercice" })).toBeNull()
})
