// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { BaseCran } from '../base/base'
import { lireFichier } from '../base/sauvegarde'
import { dateDuJour } from '../calculs/dates'
import { exercice, seance, serie } from '../fictif'

let base: BaseCran
let partages: File[]
const bouton = (nom: string | RegExp) => screen.findByRole('button', { name: nom })
const cliquer = async (nom: string | RegExp) => userEvent.click(await bouton(nom))
const JOUR = 86_400_000

beforeEach(async () => {
  base = new BaseCran()
  partages = []
  localStorage.clear()
  // jsdom n'a ni écran tactile ni feuille de partage : on les simule.
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  Object.assign(navigator, {
    canShare: () => true,
    share: async ({ files }: { files: File[] }) => void partages.push(...files),
  })
  await base.exercices.add(exercice({ nom: 'Squat' }))
  await base.seances.add(seance('2026-01-06', { creeLe: Date.now() - 20 * JOUR }))
  await base.series.add(serie('2026-01-06', { charge: 50, reps: 5 }))
})
afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  await base.delete()
})

describe('Sauvegarde', () => {
  it('rappel après 14 jours : un appui sauvegarde tout et le rappel disparaît', async () => {
    render(<App base={base} />)
    await screen.findByText("Tes séances n'ont pas encore été sauvegardées.")
    await cliquer('Sauvegarder')
    await waitFor(() => expect(screen.queryByText(/pas encore été sauvegardées/)).toBeNull())
    expect(partages[0]!.name).toBe(`revanche-sauvegarde-${dateDuJour()}.json`)
    expect(lireFichier(await partages[0]!.text())).toMatchObject({ seances: [{ id: '2026-01-06' }], series: [{ charge: 50 }] })

    await cliquer('Réglages')
    await screen.findByText(/Dernière sauvegarde : le \d\d\/\d\d\./)
  })

  it('partage refermé sans rien choisir : le rappel reste', async () => {
    Object.assign(navigator, { share: async () => Promise.reject(new DOMException('', 'AbortError')) })
    render(<App base={base} />)
    await cliquer('Sauvegarder')
    await new Promise((ok) => setTimeout(ok, 50))
    expect(screen.getByText("Tes séances n'ont pas encore été sauvegardées.")).toBeDefined()
  })

  it('exporte un CSV, qui ne compte pas comme une sauvegarde', async () => {
    render(<App base={base} />)
    await cliquer('Réglages')
    await cliquer('Exporter en CSV')
    await screen.findByText('Fichier prêt.')
    expect(partages[0]!.name).toBe(`revanche-export-${dateDuJour()}.csv`)
    expect(await partages[0]!.text()).toMatch(/2026-01-06;Séance fictive;\d+;Squat;/)
    expect(screen.getByText(/Pas encore de sauvegarde/)).toBeDefined()
  })
})

it('poids du corps : noter, corriger, supprimer, annuler', async () => {
  const aujourdhui = dateDuJour()
  await base.pesees.add({ date: '2026-01-06', valeur: 70 })
  render(<App base={base} />)
  await cliquer('Réglages')
  await cliquer(/^Poids du corps.*70 kg/)
  await cliquer('Plus : Poids')
  await cliquer('Enregistrer')
  await waitFor(async () => expect(await base.pesees.get(aujourdhui)).toEqual({ date: aujourdhui, valeur: 70.5 }))

  await cliquer(/^70 kg/)
  await cliquer('Moins : Poids')
  await cliquer(/^Corriger la pesée/)
  await waitFor(async () => expect((await base.pesees.get('2026-01-06'))!.valeur).toBe(69.5))

  await cliquer(/^Supprimer la pesée/)
  await waitFor(async () => expect(await base.pesees.count()).toBe(1))
  await cliquer('Annuler')
  await waitFor(async () => expect((await base.pesees.get('2026-01-06'))!.valeur).toBe(69.5))
})

it('poids du corps : refuse une valeur impossible', async () => {
  render(<App base={base} />)
  await cliquer('Réglages')
  await cliquer(/^Poids du corps.*à noter/)
  await cliquer('Enregistrer')
  await screen.findByText("Indique d'abord ton poids.")
  await userEvent.type(screen.getByRole('textbox', { name: 'Poids' }), '7')
  await cliquer('Enregistrer')
  await screen.findByText('Indique un poids entre 20 et 300 kg.')
  expect(await base.pesees.count()).toBe(0)
})
