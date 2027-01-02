// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from '../App'
import { BaseCran } from '../base/base'
import { exercice, seance, serie } from '../fictif'
import type { Jour } from '../modele/types'

let base: BaseCran
const bouton = (nom: string | RegExp) => screen.findByRole('button', { name: nom })
const cliquer = async (nom: string | RegExp) => userEvent.click(await bouton(nom))
const absent = (nom: string | RegExp) => expect(screen.queryByRole('button', { name: nom })).toBeNull()

/** Semaine fictive du lundi 5 au dimanche 11 janvier 2026. */
async function ouvrir(jour: number, jours: Record<string, Jour | undefined>) {
  vi.setSystemTime(new Date(2026, 0, jour, 18))
  await base.modeles.bulkAdd(
    Object.entries(jours).map(([nom, j]) => ({
      id: nom,
      nom,
      jour: j,
      exercices: [{ exerciceId: 'exo', series: 3, cibleMin: 5, cibleMax: 8, serieEnPlus: nom === 'Bras' }],
    })),
  )
  render(<App base={base} />)
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  base = new BaseCran()
  await base.exercices.add(exercice({ nom: 'Squat' }))
})
afterEach(async () => {
  cleanup()
  vi.useRealTimers()
  await base.delete()
})

const SEMAINE = { Dos: 'jeudi', Bras: 'jeudi', Jambes: 'lundi', Vacances: undefined } as const

it('jour prévu : une seule séance en gros, celle qui attend depuis le plus longtemps', async () => {
  await base.seances.bulkAdd([
    seance('2026-01-01', { modeleId: 'Dos', nom: 'Dos' }),
    seance('2026-01-07', { modeleId: 'Jambes', nom: 'Jambes', exercices: [{ exerciceId: 'exo', series: 3, cibleMin: 5, cibleMax: 8 }] }),
  ])
  await ouvrir(8, SEMAINE)
  await bouton("Prévue aujourd'hui · 1 exercice Commencer Bras")
  await screen.findByRole('heading', { name: 'Jeudi 8 janvier' })
  await screen.findByRole('img', { name: 'Ma semaine. Séances faites : mercredi 7. Séances prévues : jeudi 8.' })
  for (const ligne of ['Dos Jeudi · faite il y a 7 jours', 'Jambes Lundi · faite hier', 'Vacances Pas encore faite']) {
    await bouton(ligne)
  }

  // Les départs rares sont derrière un bouton, et se referment.
  absent(/^Séance libre/)
  await cliquer('Autre séance')
  for (const nom of [/^Refaire la dernière Jambes, faite hier/, /^Séance libre/, /^Créer une séance/]) await bouton(nom)
  await cliquer('Fermer')
  await bouton(/Commencer Bras$/)
  absent(/^Séance libre/)
})

it('page de départ : les exercices se voient, « sans match » seulement si la séance est concernée', async () => {
  await ouvrir(8, SEMAINE)
  await cliquer(/Commencer Bras$/)
  expect((await screen.findByRole('region', { name: 'Au programme' })).textContent).toContain('Squat3 x 5 à 8 reps')
  await cliquer('Sans match : +1 série Squat')
  await waitFor(() => expect(screen.getByRole('region', { name: 'Au programme' }).textContent).toContain('Squat4 x 5 à 8 reps'))
  await cliquer(/^Sans match/)
  await waitFor(() => expect(screen.getByRole('region', { name: 'Au programme' }).textContent).toContain('Squat3 x 5 à 8 reps'))

  await cliquer('Quitter')
  await cliquer(/^Jambes/)
  await screen.findByRole('region', { name: 'Au programme' })
  absent(/^Sans match/)
})

it('sans jour choisi : la liste, et de quoi choisir ses jours en une fois', async () => {
  await ouvrir(8, { Jambes: undefined, Bras: undefined })
  await bouton('Bras Pas encore faite')
  absent(/Commencer/)

  await cliquer(/^Choisir mes jours/)
  const jeudi = async () => (await screen.findAllByRole('button', { name: 'Jeudi' }))[1]! // Jambes, après Bras
  await userEvent.click(await jeudi())
  await waitFor(async () => expect((await jeudi()).getAttribute('aria-pressed')).toBe('true'))
  await cliquer('Terminé')
  await bouton(/Commencer Jambes$/)
  absent(/^Choisir mes jours/)
  expect(await base.modeles.get('Jambes')).toMatchObject({ jour: 'jeudi', exercices: [{ exerciceId: 'exo' }] })

  // Le même choix est dans « Modifier », et toucher le jour choisi l'enlève.
  await cliquer(/Commencer Jambes$/)
  await cliquer('Modifier')
  await cliquer('Jeudi')
  await waitFor(async () => expect((await base.modeles.get('Jambes'))!.jour).toBeNull())
})

it('jour de repos : pas de gros bouton, la prochaine séance et les autres', async () => {
  await ouvrir(9, SEMAINE) // un vendredi
  await screen.findByRole('heading', { name: 'Prochaine séance' })
  await bouton('Jambes Lundi, dans 3 jours · 1 exercice')
  await bouton('Dos Jeudi · pas encore faite')
  absent(/Commencer/)
})

it('séance du jour faite : la suite, et le reste replié', async () => {
  await base.seances.add(seance('2026-01-08', { modeleId: 'Dos', nom: 'Dos' }))
  await base.series.add(serie('2026-01-08', { charge: 50, reps: 5 }))
  await ouvrir(8, SEMAINE)
  await bouton('Jambes Lundi, dans 4 jours · 1 exercice')
  absent(/Commencer|^Bras|^Autre séance/)
  await cliquer('Faire une autre séance')
  await bouton(/^Bras/)
  await cliquer('Masquer les autres séances')
  await waitFor(() => absent(/^Bras/))

  // Une séance créée ce jour-là se voit tout de suite.
  await cliquer('Faire une autre séance')
  await cliquer('Autre séance')
  await cliquer(/^Créer une séance/)
  await userEvent.type(await screen.findByRole('textbox', { name: 'Nom de la séance' }), 'Gainage')
  await cliquer('Terminé')
  await bouton(/^Gainage/)
})

it('après un premier import, l’accueil ne réclame pas de sauvegarde', async () => {
  const fichier = {
    app: 'cran',
    format: 1,
    exercices: [exercice({ nom: 'Squat' })],
    modeles: [{ id: 'm', nom: 'Jambes', exercices: [{ exerciceId: 'exo', series: 3, cibleMin: 5, cibleMax: 8 }] }],
    seances: [seance('2025-11-04', { creeLe: new Date(2025, 10, 4).getTime() })],
  }
  await base.exercices.clear()
  localStorage.clear()
  await ouvrir(8, {})
  await userEvent.upload(await screen.findByLabelText('Importer mon programme'), new File([JSON.stringify(fichier)], 'a.json'))
  await bouton(/Commencer Jambes$/)
  await waitFor(() => absent('Sauvegarder'))
  localStorage.clear()
})

it('muscles laissés de côté : une ligne sur l’accueil, puis la liste et le détail', async () => {
  const exos = [
    ['couche', 'Développé couché barre', 'pectoraux'],
    ['militaire', 'Développé militaire barre', 'épaules'],
    ['tirage', 'Tirage vertical', 'dos'],
    ['terre', 'Soulevé de terre', 'jambes'],
    ['curl', 'Curl barre', 'bras'],
    ['leg', 'Leg curl assis', 'ischios'],
    ['hip', 'Hip thrust barre', 'fessiers'],
    ['mollets', 'Mollets debout à la machine', 'mollets'],
    ['triceps', 'Barre au front', 'bras'],
  ] as const
  await base.exercices.bulkAdd(exos.map(([id, nom, groupe]) => exercice({ id, nom, groupe })))
  await base.seances.bulkAdd([seance('2025-12-20'), seance('2026-01-07')])
  const noter = (date: string, exerciceId: string) => serie(date, { exerciceId, charge: 20, reps: 8 })
  await base.series.bulkAdd([
    ...exos.filter(([id]) => id !== 'militaire').map(([id]) => noter('2026-01-07', id)),
    noter('2026-01-07', 'exo'),
    noter('2025-12-20', 'militaire'),
  ])
  await ouvrir(8, { ...SEMAINE })
  await base.modeles.update('Dos', { exercices: [{ exerciceId: 'militaire', series: 3, cibleMin: 5, cibleMax: 8 }] })

  await cliquer('Abdos, épaules Pas travaillés directement depuis plus de 7 jours')
  const liste = await screen.findByRole('dialog', { name: 'Mes muscles' })
  expect(liste.textContent).toContain('Objectif : 4 par muscle')
  await bouton('Abdos, 0 série, jamais')
  await cliquer('Épaules, 0,5 série, il y a 2 semaines')
  const detail = await screen.findByRole('dialog', { name: 'Épaules' })
  await waitFor(() => expect(detail.textContent).toContain('Développé militaire barreDos · jeudi3 séries'))
  expect(detail.textContent).toMatch(/Développé couché barre1 série, comptée pour moitié0,5/)
  expect(detail.textContent).toMatch(/Le 20\/12.*il y a 2 semaines/)
  await cliquer('Retour')
  await cliquer('Fermer')
  await bouton(/^Abdos, épaules/)
})

it('muscles : rien à signaler au tout début', async () => {
  await base.seances.add(seance('2026-01-07'))
  await base.series.add(serie('2026-01-07', { charge: 20, reps: 8 }))
  await ouvrir(8, SEMAINE)
  await bouton(/Commencer/)
  expect(screen.queryByText(/depuis plus de 7 jours/)).toBeNull()
})
