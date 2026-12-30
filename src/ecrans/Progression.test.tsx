// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { App } from '../App'
import { BaseCran } from '../base/base'
import { avancerDeJours, dateDuJour } from '../calculs/dates'
import { exercice, seance, serie } from '../fictif'

let base: BaseCran
const cliquer = async (nom: string | RegExp) => userEvent.click(await screen.findByRole('button', { name: nom }))
const ilYA = (jours: number) => avancerDeJours(dateDuJour(), -jours)

beforeEach(() => {
  base = new BaseCran()
})
afterEach(async () => {
  cleanup()
  await base.delete()
})

it('montre l’évolution dans la liste, puis la courbe et les records de l’exercice', async () => {
  const [avant, apres] = [ilYA(40), ilYA(5)]
  await base.exercices.add(exercice({ nom: 'Squat' }))
  await base.seances.bulkAdd([seance(avant), seance(apres)])
  await base.series.bulkAdd([serie(avant, { charge: 60, reps: 5 }), serie(apres, { charge: 66, reps: 5 })])
  render(<App base={base} />)
  await cliquer('Progression')
  await cliquer(/^Squat.*66 kg x 5.*\+7 kg.*1RM estimé/)

  expect(await screen.findByText(/^\+7 kg$/)).toBeDefined()
  expect(screen.getByText(/^\+10 %$/)).toBeDefined()
  const courbe = screen.getByRole('slider', { name: 'Meilleur 1RM estimé par séance, en kg' })
  expect(courbe.getAttribute('aria-valuetext')).toMatch(/77 kg$/)
  expect(screen.getByText(/Pointillés : plus de 4 semaines/)).toBeDefined()
  courbe.focus()
  await userEvent.keyboard('{ArrowLeft}')
  expect(courbe.getAttribute('aria-valuetext')).toMatch(/70 kg$/)

  await cliquer('Charge')
  expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toMatch(/66 kg$/)
  const lignes = within(screen.getByRole('table', { name: 'Records' })).getAllByRole('row')
  expect(lignes.map((l) => l.textContent)).toHaveLength(3)
  expect(lignes[0]!.textContent).toMatch(/^1 rep ou plus66/)

  await cliquer('Fermer')
  await screen.findByRole('heading', { name: 'Progression' })
})

it('sans aucune séance : une phrase simple, et les anciens records restent consultables', async () => {
  await base.exercices.add(exercice({ nom: 'Squat' }))
  await base.references.add({ id: 'r', exerciceId: 'exo', source: 'Ancien carnet', charge: 50, reps: 8 })
  render(<App base={base} />)
  await cliquer('Progression')
  await screen.findByText(/Termine une première séance/)
  await cliquer(/^Squat ?50 kg x 8$/)
  await screen.findByText(/^50 kg x 8$/)
  expect(screen.getByText('Ancien carnet')).toBeDefined()
  expect(screen.queryByRole('slider')).toBeNull()
})

it('exercice assisté : rappelle que plus bas = mieux', async () => {
  const [avant, apres] = [ilYA(20), ilYA(5)]
  await base.exercices.add(exercice({ nom: 'Traction aidée', typeCharge: 'assiste' }))
  await base.seances.bulkAdd([seance(avant), seance(apres)])
  await base.series.bulkAdd([serie(avant, { charge: 12, reps: 5 }), serie(apres, { charge: 8, reps: 5 })])
  render(<App base={base} />)
  await cliquer('Progression')
  await cliquer(/^Traction aidée/)
  await screen.findByRole('slider', { name: /plus bas = mieux/ })
  expect(screen.getByText(/^-4 kg$/).className).toContain('mieux')
  expect(screen.getByText(/^-33,3 %$/)).toBeDefined()
})
