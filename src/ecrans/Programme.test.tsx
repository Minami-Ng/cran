// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { App } from '../App'
import { BaseCran } from '../base/base'
import { DELAI_ANTI_REBOND } from '../composants/Series'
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
  await userEvent.type(await screen.findByRole('textbox', { name: 'Nom de la séance' }), 'Bras')

  await cliquer('Ajouter un exercice')
  await userEvent.type(await screen.findByRole('searchbox'), 'Curl maison')
  await cliquer('Créer « Curl maison »')
  await cliquer('Biceps')
  await cliquer('Avant-bras')
  await screen.findByText('Principal : biceps. Aussi : avant-bras')
  await cliquer("Enregistrer l'exercice")
  await waitFor(async () =>
    expect(await base.exercices.toArray()).toMatchObject([{ nom: 'Curl maison', groupe: 'biceps', autresGroupes: ['avant-bras'] }]),
  )

  await cliquer('Plus : Séries')
  await waitFor(async () => expect((await base.modeles.toArray())[0]).toMatchObject({ nom: 'Bras', exercices: [{ series: 4 }] }))
  await cliquer('Terminé')
  await cliquer(/Commencer Bras$/)
  await screen.findByRole('heading', { name: 'Bras' })
  await new Promise((ok) => setTimeout(ok, DELAI_ANTI_REBOND))
  await cliquer('Commencer la séance')
  await screen.findByRole('heading', { name: 'Curl maison' })
  await new Promise((ok) => setTimeout(ok, DELAI_ANTI_REBOND))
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

it('« Modifier » dans la séance ouverte : remplacer un exercice garde sa place et sa cible', async () => {
  await base.exercices.bulkAdd([exercice({ nom: 'Squat' }), exercice({ id: 'saut', nom: 'Saut' }), exercice({ id: 'fente', nom: 'Fente' })])
  const prevu = { series: 4, cibleMin: 5, cibleMax: 6 }
  await base.modeles.add({
    id: 'm',
    nom: 'Jambes',
    exercices: [{ exerciceId: 'exo', ...prevu, consigne: 'Dos droit', chargeDepart: 40 }, { exerciceId: 'saut', ...prevu }],
  })
  const enregistres = async () => (await base.modeles.get('m'))!.exercices
  render(<App base={base} />)
  expect(screen.queryByRole('button', { name: /^Modifier/ })).toBeNull() // rien de tout cela sur l'accueil
  await cliquer(/Commencer Jambes$/)
  await cliquer('Modifier')
  await cliquer(/^A Squat/)
  await cliquer('Remplacer')
  await userEvent.type(await screen.findByRole('searchbox'), 'Fente')
  await cliquer('Fente')
  await screen.findByText('Remplacé : Squat')
  await waitFor(async () => expect(await enregistres()).toMatchObject([{ exerciceId: 'fente', ...prevu }, { exerciceId: 'saut' }]))
  // La charge et la consigne étaient celles de l'ancien exercice.
  expect((await enregistres())[0]).not.toHaveProperty('chargeDepart')
  await cliquer('Annuler')
  await waitFor(async () => expect((await enregistres())[0]).toMatchObject({ exerciceId: 'exo', chargeDepart: 40 }))

  // La séance ouverte suit le programme.
  await waitFor(async () => expect((await base.seances.toArray())[0]?.exercices).toEqual(await enregistres()))
  await cliquer('Terminé')
  await cliquer('Quitter')
  await bouton(/Commencer Jambes$/)
  expect(await base.seances.count()).toBe(0)
})

it('changer le nom depuis la séance ouverte vaut aussi pour les prochaines fois', async () => {
  await base.exercices.add(exercice({ nom: 'Squat' }))
  await base.modeles.add({
    id: 'm',
    nom: 'Jambes',
    exercices: [{ exerciceId: 'exo', series: 3, cibleMin: 5, cibleMax: 5, serieEnPlus: true }],
  })
  render(<App base={base} />)
  await cliquer(/Commencer Jambes$/)
  await cliquer(/^Sans match : \+1 série/)
  await waitFor(async () => expect((await bouton(/^Sans match/)).getAttribute('aria-pressed')).toBe('true'))
  await cliquer('Modifier')
  const nom = await screen.findByRole('textbox', { name: 'Nom de la séance' })
  await userEvent.clear(nom)
  await userEvent.type(nom, 'Bas du corps')
  await cliquer('Terminé')
  await screen.findByRole('heading', { name: 'Bas du corps' })
  expect(await base.modeles.get('m')).toMatchObject({ nom: 'Bas du corps', exercices: [{ series: 3 }] })
  // La série en plus de cette semaine reste, sans passer dans le programme.
  expect((await base.seances.toArray())[0]).toMatchObject({ nom: 'Bas du corps', exercices: [{ series: 4, serieAjoutee: true }] })

  await cliquer('Quitter')
  await bouton(/Commencer Bas du corps$/)
})

it('une séance libre se nomme et se remplit sans toucher au programme', async () => {
  await base.exercices.add(exercice({ nom: 'Squat' }))
  await base.modeles.add({ id: 'm', nom: 'Jambes', exercices: [{ exerciceId: 'exo', series: 3, cibleMin: 5, cibleMax: 5 }] })
  const avant = await base.modeles.toArray()
  render(<App base={base} />)
  await cliquer('Autre séance')
  await cliquer(/^Séance libre/)
  await cliquer('Modifier')
  await screen.findByText(/Pour cette fois seulement/)
  expect(screen.queryByRole('button', { name: 'Supprimer du programme' })).toBeNull()
  const nom = await screen.findByRole('textbox', { name: 'Nom de la séance' })
  await userEvent.clear(nom)
  await userEvent.type(nom, 'Vacances')
  await cliquer('Ajouter un exercice')
  await cliquer('Squat')
  await cliquer('Terminé')
  await screen.findByRole('heading', { name: 'Vacances' })
  await waitFor(async () =>
    expect(await base.seances.toArray()).toMatchObject([{ nom: 'Vacances', exercices: [{ exerciceId: 'exo' }] }]),
  )
  expect(await base.modeles.toArray()).toEqual(avant)
})

it('supprimer du programme depuis la séance ouverte ramène à l’accueil, sans séance en cours', async () => {
  await base.exercices.add(exercice({ nom: 'Squat' }))
  await base.modeles.add({ id: 'm', nom: 'Jambes', exercices: [{ exerciceId: 'exo', series: 3, cibleMin: 5, cibleMax: 5 }] })
  render(<App base={base} />)
  await cliquer(/Commencer Jambes$/)
  await cliquer('Modifier')
  await cliquer('Supprimer du programme')
  await cliquer('Oui, supprimer du programme')
  await bouton('Créer une séance')
  expect(await base.modeles.count()).toBe(0)
  await waitFor(async () => expect(await base.seances.count()).toBe(0))
})

it('créer une séance puis revenir sans rien remplir ne laisse pas de trace', async () => {
  render(<App base={base} />)
  await cliquer('Créer une séance')
  await cliquer('Terminé')
  await screen.findByText('Importer mon programme')
  await waitFor(async () => expect(await base.modeles.count()).toBe(0))
})

it('bibliothèque : rangée par muscle, un exercice n’entre dans l’app que si on le choisit', async () => {
  await base.exercices.add(exercice({ nom: 'Push-up', groupe: 'pectoraux' }))
  render(<App base={base} />)
  await cliquer('Réglages')
  await cliquer(/^Exercices/)
  await screen.findByRole('heading', { name: 'Pectoraux' })
  expect(screen.queryByRole('button', { name: 'Pompes' })).toBeNull() // déjà là, sous un autre nom

  await cliquer('Dos')
  expect(screen.queryByRole('button', { name: 'Push-up' })).toBeNull()
  await cliquer('Tirage vertical')
  await cliquer('Fermer')
  expect(await base.exercices.count()).toBe(1) // regarder n'ajoute rien

  await cliquer('Tirage vertical')
  await cliquer('Ajouter à mes exercices')
  await waitFor(async () => expect(await base.exercices.get('bib-tirage-vertical')).toMatchObject({ groupe: 'haut du dos' }))
})

it('exercice déjà utilisé : le type de charge est bloqué et la suppression absente', async () => {
  await base.exercices.add(exercice({ nom: 'Squat' }))
  await base.seances.add(seance('2026-01-06'))
  await base.series.add(serie('2026-01-06', { charge: 50, reps: 5 }))
  render(<App base={base} />)
  await cliquer('Réglages')
  await cliquer(/^Exercices/)
  await cliquer('Squat')
  const type = await screen.findByRole('combobox', { name: /Type de charge/ })
  await waitFor(() => expect(type).toHaveProperty('disabled', true))
  expect(screen.queryByRole('button', { name: "Supprimer l'exercice" })).toBeNull()
})
