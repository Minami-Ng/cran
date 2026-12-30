// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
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
