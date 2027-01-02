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
  await cliquer('Exercices')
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
  await screen.findByRole('button', { name: /Commencer Haut du corps$/ })
})

it('résumé : force, 3 derniers mois, régularité, muscles ; puis filtres et exercices pas encore faits', async () => {
  const [avant, apres] = [ilYA(40), ilYA(5)]
  await base.exercices.bulkAdd([
    exercice({ nom: 'Squat', objectif: { charge: 60, quantite: 5 } }),
    exercice({ id: 'curl', nom: 'Curl', groupe: 'biceps' }),
    exercice({ id: 'dips', nom: 'Dips', groupe: 'triceps', typeCharge: 'poids-du-corps' }),
  ])
  await programme()
  await base.pesees.add({ date: apres, valeur: 70 })
  await base.seances.bulkAdd([seance(avant), seance(apres)])
  await base.series.bulkAdd([
    serie(avant, { charge: 72, reps: 5 }),
    serie(apres, { charge: 60, reps: 5 }),
    serie(apres, { charge: 60, reps: 6 }),
    serie(apres, { exerciceId: 'dips', reps: 8 }),
    serie(avant, { exerciceId: 'dips', reps: 6 }),
  ])
  render(<App base={base} />)
  await cliquer('Progression')
  const force = await screen.findByRole('region', { name: 'Ma force' })
  // Meilleur des 4 semaines avant la dernière séance : 60 x 6 = 72 kg, face à 84 kg.
  expect(force.textContent).toMatch(/Squat72.kg60.kg x 6, le .*1 x ton poids86 % de ton meilleur niveau/)
  // Aux dips, le poids du corps compte : 70 kg x 8.
  expect(force.textContent).toMatch(/Dips88,7.kg8 reps, le .*1,3 x ton poidsTon meilleur niveau\+4,7.kg en 3 mois$/)
  expect(screen.getByRole('region', { name: 'Mes objectifs' }).textContent).toMatch(/Squat.*Objectif atteint : 60.kg x 5/)
  const regularite = screen.getByRole('region', { name: 'Ma régularité' })
  expect(within(regularite).getByRole('img').getAttribute('aria-label')).toMatch(/: 1, .*1/)
  const muscles = screen.getByRole('region', { name: 'Mes muscles' })
  const noms = within(within(muscles).getByRole('region', { name: 'À compléter' })).getAllByRole('button')
  expect(noms.map((b) => b.getAttribute('aria-label')).slice(-3)).toEqual([
    'Triceps, 1 série, il y a 5 jours',
    'Fessiers, 1 série, indirectement',
    'Quadriceps, 2 séries, il y a 5 jours',
  ])
  await cliquer(/^Fessiers/)
  expect((await screen.findByRole('dialog', { name: 'Fessiers' })).textContent).toMatch(/Squat2 séries, comptées pour moitié1/)
  await cliquer('Retour')
  await screen.findByRole('region', { name: 'Ma force' })

  // Les chiffres mènent à la liste qui les explique.
  await cliquer('1 exercice en progrès')
  await screen.findByRole('button', { name: /^Dips.*\+2 reps/ })
  expect(screen.queryByRole('button', { name: /^Squat/ })).toBeNull()
  await cliquer('Tous')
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
  await cliquer('Exercices')
  await cliquer(/^Traction aidée/)
  await screen.findByRole('slider', { name: /plus bas = mieux/ })
  expect(screen.getByText(/^-4 kg$/).className).toContain('mieux')
  expect(screen.getByText(/^-33,3 %$/)).toBeDefined()
})

it('records : la liste complète par muscle, ou seulement ceux battus récemment', async () => {
  const [ancienne, avant, apres] = [ilYA(300), ilYA(20), ilYA(5)]
  await base.exercices.bulkAdd([
    exercice({ nom: 'Squat' }),
    exercice({ id: 'curl', nom: 'Curl', groupe: 'biceps' }),
    exercice({ id: 'rowing', nom: 'Rowing', groupe: 'dos' }),
  ])
  await base.references.add({ id: 'r', exerciceId: 'rowing', source: 'Ancien carnet', charge: 50, reps: 8 })
  await base.seances.bulkAdd([seance(ancienne), seance(avant), seance(apres)])
  await base.series.bulkAdd([
    serie(ancienne, { exerciceId: 'curl', charge: 20, reps: 8 }),
    serie(avant, { charge: 60, reps: 5 }),
    serie(apres, { charge: 66, reps: 5 }),
    serie(apres, { exerciceId: 'curl', charge: 18, reps: 8 }),
  ])
  render(<App base={base} />)
  await cliquer('Progression')
  await cliquer('1 record battu')
  await screen.findByRole('button', { name: /^Squat.*66 kg x 5.*\+7 kg 1RM estimé/ })
  expect(screen.queryByRole('button', { name: /^Curl/ })).toBeNull()

  await cliquer('Tous')
  await screen.findByRole('button', { name: /^Curl.*20 kg x 8$/ })
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'Bras',
    'Jambes',
    'Anciens records, sans date',
  ])
  await cliquer(/^Rowing ?50 kg x 8$/)
  await cliquer('Fermer')
  await cliquer('Bras')
  expect(screen.queryByRole('button', { name: /^Squat/ })).toBeNull()
  await cliquer(/^Curl/)
  await screen.findByRole('dialog', { name: 'Curl' })
  await cliquer('Fermer')
  // On retrouve la vue d'où l'on vient.
  expect((await screen.findByRole('button', { name: 'Records' })).getAttribute('aria-pressed')).toBe('true')
})

it('reprise après une longue pause : comparée à la séance d’avant', async () => {
  const [avant, apres] = [ilYA(300), ilYA(5)]
  await base.exercices.bulkAdd([exercice({ nom: 'Squat' }), exercice({ id: 'curl', nom: 'Curl' })])
  await base.seances.bulkAdd([seance(avant), seance(apres)])
  await base.series.bulkAdd([
    serie(avant, { charge: 60, reps: 5 }),
    serie(avant, { exerciceId: 'curl', charge: 10, reps: 8 }),
    serie(apres, { charge: 66, reps: 5 }),
  ])
  render(<App base={base} />)
  await cliquer('Progression')
  await screen.findByText('Ton meilleur niveau')
  await cliquer('Exercices')
  await screen.findByRole('heading', { name: 'Il y a plus de 3 mois' })
  await cliquer(/^Squat.*\+7 kg.*depuis/)
  await screen.findByRole('heading', { name: "Depuis la séance d'avant" })
})

it('un exercice dont le muscle est trop large se précise en deux appuis, et compte aussitôt', async () => {
  await base.exercices.add(exercice({ nom: 'Exercice inventé' }))
  await base.seances.add(seance(ilYA(1)))
  await base.series.bulkAdd([serie(ilYA(1), { charge: 20, reps: 8 }), serie(ilYA(1), { charge: 20, reps: 8 })])
  // Un autre exercice, pour que la liste des muscles s'affiche.
  await base.exercices.add(exercice({ id: 'curl', nom: 'Curl barre', groupe: 'bras' }))
  await base.series.add(serie(ilYA(1), { exerciceId: 'curl', charge: 20, reps: 8 }))
  render(<App base={base} />)
  await cliquer('Progression')
  await cliquer('Exercice inventé')
  await screen.findByText(/« Jambes » est trop large/)
  await cliquer('Ischios')
  // Le mot remplacé reste à sa place : les autres boutons ne bougent pas sous le doigt.
  expect((await screen.findByRole('button', { name: 'Jambes' })).getAttribute('aria-pressed')).toBe('false')
  await cliquer("Enregistrer l'exercice")
  await screen.findByRole('button', { name: 'Ischios, 2 séries, hier' })
  expect(screen.queryByText(/quel muscle/)).toBeNull()
  expect(await base.exercices.get('exo')).toMatchObject({ groupe: 'ischios', autresGroupes: [] })
})
