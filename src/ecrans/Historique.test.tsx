// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { BaseCran } from '../base/base'
import { avancerDeJours, dateDuJour } from '../calculs/dates'
import { DELAI_ANTI_REBOND } from '../composants/Series'
import { exercice, seance, serie } from '../fictif'

let base: BaseCran
const bouton = (nom: string | RegExp) => screen.findByRole('button', { name: nom })
const cliquer = async (nom: string | RegExp) => userEvent.click(await bouton(nom))
const [A, B] = ['2026-01-06', '2026-01-13']
/** Une ligne de la liste commence par le jour. */
const LIGNE_A = /^mar\. 6 Jambes/
const rebond = () => new Promise((ok) => setTimeout(ok, DELAI_ANTI_REBOND))
const deLaSeance = async (seanceId: string) =>
  (await base.series.where('seanceId').equals(seanceId).sortBy('ordre')).map((s) => [s.exerciceId, s.charge, s.reps])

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
    await bouton('mar. 13 Mixte Rowing')
    await bouton('mar. 6 Jambes Squat')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filtrer les séances' }), 'Squat')
    await bouton('mar. 6 50 kg x 5, 4 Jambes')
    expect(screen.queryByRole('button', { name: /Mixte/ })).toBeNull()
  })

  it('filtre par muscle, principal ou non, et par nom de séance', async () => {
    const selection = () => screen.getByRole('combobox', { name: 'Filtrer les séances' })
    await cliquer('Bras') // le rowing fait aussi travailler les biceps
    await bouton(/13 Mixte/)
    expect(screen.queryByRole('button', { name: LIGNE_A })).toBeNull()

    await userEvent.selectOptions(selection(), 'seance:Jambes')
    await bouton(LIGNE_A)
    expect(screen.queryByRole('button', { name: /13 Mixte/ })).toBeNull()
    await cliquer('Dos')
    await screen.findByText('Aucune séance avec ces filtres.')
    await cliquer('Tous')
    await bouton(LIGNE_A)
  })

  it('corriger une série : enregistré tout de suite, avec annulation', async () => {
    await cliquer(LIGNE_A)
    await cliquer(/^Série 2/)
    await userEvent.dblClick(await bouton('Plus : Charge'))
    await waitFor(async () => expect(await base.series.get('a2')).toMatchObject({ charge: 55, reps: 4 }))
    await cliquer('Annuler')
    await waitFor(async () => expect(await base.series.get('a2')).toMatchObject({ charge: 50, reps: 4 }))
  })

  it('supprimer une série demande un second appui, et un rebond du doigt ne compte pas', async () => {
    await cliquer(LIGNE_A)
    await cliquer(/^Série 2/)
    await userEvent.dblClick(await bouton('Supprimer la série'))
    const confirmer = await bouton('Oui, supprimer')
    await rebond()
    expect(await base.series.count()).toBe(3)
    await userEvent.click(confirmer)
    await waitFor(async () => expect(await base.series.count()).toBe(2))
    await screen.findByText('Série supprimée')
    await cliquer('Annuler')
    await waitFor(async () => expect(await base.series.count()).toBe(3))
  })

  it('une ancienne série d’échauffement peut redevenir une série normale', async () => {
    await base.series.update('a1', { echauffement: true })
    await cliquer(LIGNE_A)
    await cliquer(/^Échauffement.*50 kg x 5/)
    await cliquer('Échauffement')
    await waitFor(async () => expect((await base.series.get('a1'))!.echauffement).toBe(false))
    expect((await bouton('Échauffement')).getAttribute('aria-pressed')).toBe('false')
  })

  it('ajouter une série oubliée : le panneau se ferme quand le nombre prévu est atteint', async () => {
    await cliquer(LIGNE_A)
    await cliquer('Ajouter une série : Squat')
    await cliquer('Valider la série 3')
    await screen.findByText('Squat : série 3 ajoutée')
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Valider la série/ })).toBeNull())
    expect(await deLaSeance(A)).toEqual([['exo', 50, 5], ['exo', 50, 4], ['exo', 50, 4]])
  })

  it('ajouter un exercice oublié : les séries s’enchaînent, et « Annuler » n’en laisse aucune trace', async () => {
    const liste = async () => (await base.seances.get(A))!.exercices.map((e) => e.exerciceId)
    await cliquer(LIGNE_A)
    await cliquer('Ajouter un exercice')
    await cliquer('Pompes')
    await cliquer('Moins : Reps')
    await cliquer('Valider la série 1')
    await screen.findByText('Pompes : série 1 ajoutée')
    expect(await liste()).toEqual(['pompe'])
    await cliquer('Annuler')
    await bouton('Valider la série 1')
    expect(await liste()).toEqual([])
    expect(await deLaSeance(A)).toHaveLength(2)

    for (const n of [1, 2, 3]) {
      const valider = await bouton(`Valider la série ${n}`)
      await rebond()
      await userEvent.click(valider)
    }
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Valider la série/ })).toBeNull())
    expect((await deLaSeance(A)).slice(2)).toEqual([['pompe', undefined, 8], ['pompe', undefined, 8], ['pompe', undefined, 8]])
    expect(await liste()).toEqual(['pompe'])
  })

  it('remplacer un exercice garde ses séries, et s’annule', async () => {
    await base.exercices.add(exercice({ id: 'avant', nom: 'Front squat' }))
    await cliquer(LIGNE_A)
    await cliquer('Changer Squat')
    await cliquer('Front squat')
    await screen.findByText('Squat remplacé par Front squat')
    await screen.findByRole('heading', { name: 'Front squat' })
    expect(await deLaSeance(A)).toEqual([['avant', 50, 5], ['avant', 50, 4]])
    expect((await base.seances.get(A))!.exercices.map((e) => e.exerciceId)).toEqual(['avant'])
    await cliquer('Annuler')
    await screen.findByRole('heading', { name: 'Squat' })
    expect(await deLaSeance(A)).toEqual([['exo', 50, 5], ['exo', 50, 4]])
  })

  it('remplacer par un exercice dont la charge se compte autrement : elle est demandée avant', async () => {
    await base.exercices.add(exercice({ id: 'gobelet', nom: 'Squat gobelet', typeCharge: 'halteres', pas: 2 }))
    await cliquer(LIGNE_A)
    await cliquer('Changer Squat')
    await cliquer('Squat gobelet')
    await screen.findByText('Squat gobelet, pour les 2 séries')
    expect(screen.queryByRole('textbox', { name: 'Reps' })).toBeNull()
    await cliquer("Remplacer l'exercice")
    await screen.findByText("Indique d'abord la charge.")
    expect(await deLaSeance(A)).toEqual([['exo', 50, 5], ['exo', 50, 4]])
    await userEvent.type(screen.getByRole('textbox', { name: 'Charge' }), '24')
    await cliquer("Remplacer l'exercice")
    await screen.findByText('Squat remplacé par Squat gobelet')
    expect(await deLaSeance(A)).toEqual([['gobelet', 24, 5], ['gobelet', 24, 4]])
  })

  it('jamais deux fois le même exercice dans une séance', async () => {
    await base.series.add(serie(A, { id: 'a3', exerciceId: 'pompe', reps: 10, ordre: 3 }))
    await cliquer(LIGNE_A)
    await cliquer('Changer Squat')
    await cliquer('Pompes')
    await screen.findByText('Pompes est déjà dans la séance.')
    expect(await deLaSeance(A)).toHaveLength(3)
  })

  it('retirer un exercice en deux appuis, avec annulation', async () => {
    await base.series.add(serie(A, { id: 'a3', exerciceId: 'pompe', reps: 10, ordre: 3 }))
    await cliquer(LIGNE_A)
    await cliquer('Changer Squat')
    await cliquer('Retirer de la séance')
    await screen.findByText('Retiré : Squat')
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Squat' })).toBeNull())
    expect(await deLaSeance(A)).toEqual([['pompe', undefined, 10]])
    await cliquer('Annuler')
    await screen.findByRole('heading', { name: 'Squat' })
    expect(await deLaSeance(A)).toHaveLength(3)
  })

  it('un exercice prévu mais pas noté est proposé en premier', async () => {
    await base.seances.update(A, { exercices: [{ exerciceId: 'exo', series: 2, cibleMin: 5, cibleMax: 5 }, { exerciceId: 'rowing', series: 2, cibleMin: 8, cibleMax: 8 }] })
    await cliquer(LIGNE_A)
    expect(screen.queryByRole('heading', { name: 'Rowing' })).toBeNull()
    await cliquer('Ajouter un exercice')
    const titre = await screen.findByRole('heading', { name: 'Prévus ce jour-là' })
    expect(titre.nextElementSibling?.textContent).toBe('Rowing')
  })

  it('une séance vidée de ses séries n’est pas gardée, sauf si on revient dessus', async () => {
    await cliquer('mar. 13 Mixte Rowing')
    await cliquer('Changer Rowing')
    await cliquer('Retirer de la séance')
    await screen.findByText('Sans aucune série, cette séance ne sera pas gardée.')
    await cliquer('Fermer')
    await screen.findByText('Séance sans série, non gardée.')
    await waitFor(async () => expect(await base.seances.count()).toBe(1))
    await cliquer('Annuler')
    await bouton('mar. 13 Mixte Aucune série')
  })

  it('côtés notés séparément : après la gauche, on enchaîne sur la droite', async () => {
    await base.exercices.add(exercice({ id: 'fente', nom: 'Fente', typeCharge: 'halteres', parCote: true }))
    await base.series.bulkAdd([
      serie(A, { exerciceId: 'fente', charge: 10, reps: 8, cote: 'gauche', ordre: 3 }),
      serie(A, { exerciceId: 'fente', charge: 10, reps: 8, cote: 'droite', ordre: 4 }),
    ])
    await cliquer(LIGNE_A)
    await cliquer('Ajouter une série : Fente')
    await userEvent.dblClick(await bouton('Valider la série 2, gauche'))
    const droite = await bouton('Valider la série 2, droite')
    await rebond()
    await userEvent.click(droite)
    await bouton('Valider la série 3, gauche')
    await cliquer('Terminé')
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Valider la série/ })).toBeNull())
    const fentes = await base.series.where('exerciceId').equals('fente').sortBy('ordre')
    expect(fentes.map((s) => s.cote)).toEqual(['gauche', 'droite', 'gauche', 'droite'])
  })

  it('changer la date : la nouvelle s’affiche, et « Annuler » rend celle du départ', async () => {
    await cliquer(LIGNE_A)
    await screen.findByText(/^Mardi 6 janvier/)
    const date = await screen.findByLabelText('Date')
    fireEvent.focus(date)
    // Le calendrier peut faire passer par plusieurs jours avant le bon.
    fireEvent.change(date, { target: { value: '2025-12-29' } })
    await screen.findByText('Date changée : lundi 29 décembre 2025.')
    fireEvent.change(date, { target: { value: B } })
    await screen.findByText(/^Date changée : mardi 13 janvier.* Ce jour-là, il y a aussi « Mixte »\.$/)
    expect((await base.seances.get(A))!.date).toBe(B)
    await cliquer('Annuler')
    await waitFor(async () => expect((await base.seances.get(A))!.date).toBe(A))
  })

  it('changer la date, sauf pour une date future', async () => {
    await cliquer(LIGNE_A)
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
    await cliquer(LIGNE_A)
    fireEvent.change(await screen.findByLabelText('Arrivée'), { target: { value: '18:05' } })
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '19:12' } })
    await screen.findByText(/^Mardi 6 janvier.* · 1 h 07$/)
    expect(await base.seances.get(A)).toMatchObject({ heureDebut: '18:05', heureFin: '19:12' })
  })

  it('supprimer une séance : confirmation, puis ses séries partent aussi', async () => {
    await cliquer(LIGNE_A)
    await cliquer('Supprimer cette séance')
    await screen.findByText(/Supprimer cette séance et ses 2 séries/)
    expect(defiler).toHaveBeenCalled()
    expect(await base.seances.count()).toBe(2)
    await cliquer('Oui, supprimer la séance')
    await bouton(/13 Mixte/)
    expect(screen.queryByRole('button', { name: LIGNE_A })).toBeNull()
    expect((await base.series.toArray()).map((s) => s.id)).toEqual(['b1'])
  })
})

describe('Séance faite sans l’app', () => {
  const hier = avancerDeJours(dateDuJour(), -1)
  const prevu = (exerciceId: string) => ({ exerciceId, series: 2, cibleMin: 5, cibleMax: 5 })
  const creee = async () => (await base.seances.toArray()).find((s) => s.nom === 'Séance A')

  beforeEach(async () => {
    await base.modeles.add({ id: 'm', nom: 'Séance A', exercices: [prevu('exo'), prevu('rowing')] })
  })

  it('datée d’hier, elle se remplit en un appui par série', async () => {
    await cliquer('Séance oubliée')
    await userEvent.dblClick(await bouton('Séance A'))
    for (const attendu of [['Squat', 1], ['Squat', 2], ['Rowing', 1], ['Rowing', 2]] as const) {
      await screen.findByRole('button', { name: `Valider la série ${attendu[1]}` })
      await waitFor(() => expect(screen.getAllByRole('heading', { name: attendu[0] })).toHaveLength(2))
      await rebond()
      await cliquer(`Valider la série ${attendu[1]}`)
      await screen.findByText(`${attendu[0]} : série ${attendu[1]} ajoutée`)
    }
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Valider la série/ })).toBeNull())
    const seanceCreee = (await creee())!
    expect(seanceCreee).toMatchObject({ date: hier, modeleId: 'm', terminee: true })
    expect(await base.seances.count()).toBe(3)
    expect(await deLaSeance(seanceCreee.id)).toEqual([['exo', 50, 5], ['exo', 50, 4], ['rowing', 30, 8], ['rowing', 30, 8]])
    await cliquer('Fermer')
    await bouton(/Séance A Squat, Rowing$/)
  })

  it('refermée sans rien noter, elle n’est pas gardée', async () => {
    await cliquer('Séance oubliée')
    await cliquer('Séance A')
    await bouton('Valider la série 1')
    await cliquer('Fermer')
    await screen.findByText('Séance sans série, non gardée.')
    await waitFor(async () => expect(await creee()).toBeUndefined())
  })

  it('prévient si une séance est déjà notée ce jour-là, et n’accepte pas le futur', async () => {
    await cliquer('Séance oubliée')
    const date = await screen.findByLabelText('Date')
    fireEvent.change(date, { target: { value: A } })
    await screen.findByText('Déjà notée ce jour-là : Jambes.')
    fireEvent.change(date, { target: { value: '2099-01-01' } })
    await screen.findByText("Cette date n'est pas encore passée.")
    await cliquer('Séance A')
    await waitFor(async () => expect((await creee())?.date).toBe(A))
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
