// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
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

it('sans aucune séance : ce que la page montrera, et les anciens records restent consultables', async () => {
  await base.exercices.add(exercice({ nom: 'Squat' }))
  await base.references.add({ id: 'r', exerciceId: 'exo', source: 'Ancien carnet', charge: 50, reps: 8 })
  render(<App base={base} />)
  await cliquer('Progression')
  await screen.findByText('Ta courbe se dessinera ici')
  await cliquer(/^Squat ?50 kg x 8$/)
  await screen.findByText(/^50 kg x 8$/)
  expect(screen.getByText('Ancien carnet')).toBeDefined()
  expect(screen.queryByRole('slider')).toBeNull()
})

const programme = () =>
  base.modeles.add({
    id: 'm',
    nom: 'Haut du corps',
    exercices: [
      { exerciceId: 'exo', series: 3, cibleMin: 5, cibleMax: 8, chargeDepart: 40 },
      { exerciceId: 'curl', series: 3, cibleMin: 8, cibleMax: 8 },
    ],
  })

it('avant la première séance : les points de départ du programme, un objectif, puis le chemin vers la séance', async () => {
  await base.exercices.bulkAdd([exercice({ nom: 'Squat' }), exercice({ id: 'curl', nom: 'Curl' })])
  await programme()
  render(<App base={base} />)
  await cliquer('Progression')
  await screen.findByRole('heading', { name: 'Haut du corps' })
  await cliquer(/^Squat.*Départ 40 kg · 3 x 5 à 8 reps/)
  await cliquer('Fixer un objectif')
  // Les compteurs partent du programme : 40 kg x 5.
  await cliquer('Plus : Charge')
  await cliquer("Enregistrer l'objectif")
  await screen.findByText(/^42,5 kg x 5$/)
  await screen.findByText('Pas encore fait.')
  expect(await base.exercices.get('exo')).toMatchObject({ objectif: { charge: 42.5, quantite: 5 } })

  await cliquer('Fermer')
  await screen.findByText(/Objectif 42,5 kg x 5/)
  await cliquer('Choisir ma séance')
  await screen.findByRole('button', { name: 'Commencer Haut du corps' })
})

it('bilan sur 3 mois, filtres, et exercices pas encore faits', async () => {
  const [avant, apres] = [ilYA(40), ilYA(5)]
  await base.exercices.bulkAdd([
    exercice({ nom: 'Squat', objectif: { charge: 60, quantite: 5 } }),
    exercice({ id: 'curl', nom: 'Curl', groupe: 'biceps' }),
    exercice({ id: 'dips', nom: 'Dips', groupe: 'triceps', typeCharge: 'poids-du-corps' }),
  ])
  await programme()
  await base.seances.bulkAdd([seance(avant), seance(apres)])
  await base.series.bulkAdd([
    serie(avant, { charge: 50, reps: 5 }),
    serie(apres, { charge: 60, reps: 5 }),
    serie(apres, { exerciceId: 'dips', reps: 8 }),
  ])
  render(<App base={base} />)
  await cliquer('Progression')
  const bilan = (await screen.findByRole('heading', { name: 'Ces 3 derniers mois' })).parentElement!
  expect(bilan.textContent).toMatch(/2séances1en progrès1record battu$/)
  await screen.findByRole('button', { name: /^Squat.*Objectif atteint : 60 kg x 5/ })
  await screen.findByText('Pas encore faits (1)')

  await cliquer('Objectifs')
  expect(screen.queryByRole('button', { name: /^Dips/ })).toBeNull()
  expect(screen.queryByText(/Pas encore faits/)).toBeNull()
  await cliquer('Tous')
  await cliquer(/^Squat/)
  await screen.findByText(/^Atteint le /)
  await cliquer('Viser plus haut')
  await cliquer("Retirer l'objectif")
  await cliquer('Fixer un objectif')
  // Sans objectif, les compteurs repartent de la meilleure série de la dernière fois.
  expect(await screen.findByRole('textbox', { name: 'Charge' })).toHaveProperty('value', '60')
  await waitFor(async () => expect((await base.exercices.get('exo'))!.objectif).toBeUndefined())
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
