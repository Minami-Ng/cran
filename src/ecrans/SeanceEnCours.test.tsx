// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { BaseCran } from '../base/base'
import { exercice, seance, serie } from '../fictif'
import { DELAI_ANTI_REBOND } from '../composants/Series'

const J = '2026-01-06'
let base: BaseCran
const bouton = (nom: string | RegExp) => screen.findByRole('button', { name: nom })
const attendre = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
const duJour = async () => (await base.series.toArray()).filter((s) => s.seanceId !== J).sort((a, b) => a.ordre - b.ordre)

beforeEach(async () => {
  base = new BaseCran()
  await base.exercices.bulkAdd([exercice({ nom: 'Squat' }), exercice({ id: 'saut', nom: 'Saut', typeCharge: 'sans-charge' })])
  await base.modeles.add({
    id: 'm',
    nom: 'Jambes',
    exercices: [
      { exerciceId: 'exo', series: 2, cibleMin: 5, cibleMax: 5, enchaineAvecSuivant: true },
      { exerciceId: 'saut', series: 2, cibleMin: 3, cibleMax: 3 },
    ],
  })
  await base.seances.add(seance(J))
  await base.series.bulkAdd([serie(J, { charge: 50, reps: 5 }), serie(J, { charge: 50, reps: 4 })])
})
afterEach(async () => {
  cleanup()
  await base.delete()
})

async function demarrer() {
  render(<App base={base} />)
  await userEvent.click(await bouton('Jambes'))
  await bouton('Valider la série 1')
}

describe('Écran Séance', () => {
  it('une série identique à la dernière fois se note en 1 appui, puis A2 s’affiche', async () => {
    await demarrer()
    expect(screen.getByText(/^06\/01.* : 50 kg x 5, 4$/)).toBeDefined()
    await userEvent.click(await bouton('Valider la série 1'))
    await screen.findByRole('heading', { name: 'Saut' })
    expect(await duJour()).toMatchObject([{ exerciceId: 'exo', charge: 50, reps: 5, ordre: 1 }])
  })

  it('échauffement : une étape au départ, validée une seule fois, même après fermeture', async () => {
    await base.modeles.update('m', { rappel: '3 min de vélo\n10 squats lents' })
    render(<App base={base} />)
    await userEvent.dblClick(await bouton('Jambes'))
    await screen.findByRole('heading', { name: 'Échauffement' })
    await userEvent.click(await bouton('Échauffement fait')) // trop tôt : c'est un rebond du doigt
    await attendre(DELAI_ANTI_REBOND)
    expect(screen.getAllByRole('listitem').map((e) => e.textContent)).toEqual(['3 min de vélo', '10 squats lents'])

    await userEvent.dblClick(await bouton('Échauffement fait'))
    await bouton('Valider la série 1')
    await attendre(50)
    expect(await duJour()).toHaveLength(0) // le second appui n'a pas validé une série par erreur
    expect(screen.queryByText(/chauffement/)).toBeNull()

    cleanup()
    render(<App base={base} />)
    await bouton('Valider la série 1')
    expect(screen.queryByText(/chauffement/)).toBeNull()
  })

  it('échauffement : se tromper de séance ne laisse aucune trace', async () => {
    await base.modeles.update('m', { rappel: '3 min de vélo' })
    render(<App base={base} />)
    await userEvent.click(await bouton('Jambes'))
    await userEvent.click(await bouton('Changer de séance'))
    await bouton('Jambes')
    expect(await base.seances.count()).toBe(1)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('les consignes sont ouvertes la première fois, fermées ensuite', async () => {
    const prevus = (await base.modeles.get('m'))!.exercices
    await base.modeles.update('m', { exercices: prevus.map((e) => ({ ...e, consigne: 'Dos droit.', enchaineAvecSuivant: false })) })
    await demarrer()
    const volet = () => screen.getByText('Consignes').closest('details')!
    expect(volet().open).toBe(false) // Squat : déjà fait
    await userEvent.click(await bouton('Exercice suivant'))
    await screen.findByRole('heading', { name: 'Saut' })
    expect(volet().open).toBe(true)
    await userEvent.click(await bouton('Valider la série 1'))
    await waitFor(() => expect(volet().open).toBe(false))
  })

  it('noter chaque côté se choisit dans la liste', async () => {
    await base.exercices.update('exo', { parCote: true })
    await demarrer()
    await userEvent.click(await bouton(/Liste$/))
    await userEvent.click(await bouton('Modifier Squat'))
    await userEvent.click(await bouton('Noter chaque côté'))
    await userEvent.click(await bouton('Fermer'))
    await userEvent.click(await bouton('Valider la série 1, gauche'))
    await userEvent.click(await bouton('Valider la série 1, droite'))
    await attendre(DELAI_ANTI_REBOND)
    await userEvent.click(await bouton(/Valider la série 1/))
    await waitFor(async () => expect((await duJour()).map((s) => s.cote)).toEqual(['gauche', 'droite']))
  })

  it('un double appui involontaire ne note qu’une série', async () => {
    await demarrer()
    await userEvent.dblClick(await bouton('Valider la série 1'))
    await screen.findByRole('heading', { name: 'Saut' })
    await attendre(50)
    expect(await duJour()).toHaveLength(1)
  })

  it('fermer l’app en pleine séance ne perd rien et reprend au bon exercice', async () => {
    await demarrer()
    await userEvent.click(await bouton('Valider la série 1'))
    await screen.findByRole('heading', { name: 'Saut' })
    cleanup()
    base.close()
    base = new BaseCran()
    render(<App base={base} />)
    await screen.findByRole('heading', { name: 'Saut' })
    expect(await duJour()).toHaveLength(1)
  })

  it('corriger ou supprimer une série : 2 appuis, avec annulation', async () => {
    await demarrer()
    await userEvent.click(await bouton('Valider la série 1'))
    await userEvent.click(await bouton('Exercice précédent'))

    await userEvent.click(await bouton(/^Série 1/))
    await userEvent.click(await bouton('Plus : Charge'))
    await waitFor(async () => expect((await duJour())[0]!.charge).toBe(52.5))
    await userEvent.click(await bouton('Annuler'))
    await waitFor(async () => expect((await duJour())[0]!.charge).toBe(50))

    await userEvent.click(await bouton(/^Série 1/))
    await userEvent.click(await bouton('Supprimer la série'))
    await waitFor(async () => expect(await duJour()).toHaveLength(0))
    await userEvent.click(await bouton('Annuler'))
    await waitFor(async () => expect(await duJour()).toHaveLength(1))
  })

  it('saisie au clavier avec une virgule', async () => {
    await demarrer()
    const charge = screen.getByRole('textbox', { name: 'Charge' })
    await userEvent.clear(charge)
    await userEvent.type(charge, '52,5')
    await userEvent.click(await bouton('Valider la série 1'))
    await screen.findByText(/Record : 52,5 kg x 5/)
    expect((await duJour())[0]!.charge).toBe(52.5)
  })

  it('séance complète jusqu’à la fin', async () => {
    await demarrer()
    for (const nom of ['Valider la série 1', 'Valider la série 1', 'Valider la série 2', 'Valider la série 2', 'Terminer la séance']) {
      await userEvent.click(await bouton(nom))
      await attendre(DELAI_ANTI_REBOND)
    }
    await screen.findByText('Séance enregistrée : 4 séries.')
    expect(await base.seances.filter((s) => !s.terminee).count()).toBe(0)
  }, 10_000)
})

describe('Accueil', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    await base.modeles.bulkAdd(
      ['Lundi dos', 'Jeudi bras'].map((nom) => ({ id: nom, nom, exercices: [{ exerciceId: 'exo', series: 1, cibleMin: 5, cibleMax: 5 }] })),
    )
  })
  afterEach(() => void vi.useRealTimers())

  it('le jour d’une séance prévue, elle seule est proposée ; le reste est à un appui', async () => {
    vi.setSystemTime(new Date(2026, 0, 12)) // un lundi
    render(<App base={base} />)
    await bouton('Lundi dos')
    expect(screen.queryByRole('button', { name: 'Jambes' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Séance vide' })).toBeNull()

    await userEvent.click(await bouton('Autres choix'))
    for (const nom of ['Jambes', 'Jeudi bras', 'Séance vide']) expect(await bouton(nom)).toBeDefined()
  })

  it('un jour sans séance prévue, toutes les séances restent visibles', async () => {
    vi.setSystemTime(new Date(2026, 0, 16)) // un vendredi
    render(<App base={base} />)
    for (const nom of ['Jambes', 'Lundi dos', 'Jeudi bras']) expect(await bouton(nom)).toBeDefined()
  })
})
