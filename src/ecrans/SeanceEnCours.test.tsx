// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
/** Avance l'horloge des appuis, au lieu d'attendre pour de vrai à chaque bouton. */
let avance = 0
const horloge = performance.now.bind(performance)
const rebondPasse = () => void (avance += DELAI_ANTI_REBOND)
const duJour = async () => (await base.series.toArray()).filter((s) => s.seanceId !== J).sort((a, b) => a.ordre - b.ordre)

beforeEach(async () => {
  vi.spyOn(performance, 'now').mockImplementation(() => horloge() + avance)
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
  vi.restoreAllMocks()
  await base.delete()
})

/** L'accueil, puis la page de départ. Le délai évite que le second appui passe pour un rebond du doigt. */
async function ouvrir() {
  render(<App base={base} />)
  await userEvent.click(await bouton('Commencer Jambes'))
  await screen.findByRole('heading', { name: 'Jambes' })
  rebondPasse()
}

/** « Jambes » est un superset : Squat et Saut sur la même page. */
async function demarrer() {
  await ouvrir()
  await userEvent.click(await bouton('Commencer la séance'))
  await bouton('Valider la série 1')
  rebondPasse()
}
const separer = async () => {
  const prevus = (await base.modeles.get('m'))!.exercices
  await base.modeles.update('m', { exercices: prevus.map((e) => ({ ...e, consigne: 'Dos droit.', enchaineAvecSuivant: false })) })
}

describe('Écran Séance', () => {
  it('exercice seul : une série identique à la dernière fois se note en 1 appui', async () => {
    await separer()
    await demarrer()
    await screen.findByText(/50 kg x 5, 4$/)
    await userEvent.click(await bouton('Valider la série 1'))
    await bouton('Valider la série 2')
    expect(await duJour()).toMatchObject([{ exerciceId: 'exo', charge: 50, reps: 5, ordre: 1 }])
  })

  it('superset : les deux exercices sur la même page, notés en 1 appui, annulés en 1 appui', async () => {
    await demarrer()
    await screen.findByRole('heading', { name: 'A1 Squat' })
    await screen.findByRole('heading', { name: 'A2 Saut' })
    expect(screen.getByText(/50 kg x 5, 4$/)).toBeDefined()
    expect(screen.queryByText(/première fois/i)).toBeNull() // rien à dire d'un exercice encore jamais fait
    await userEvent.click(screen.getAllByRole('button', { name: 'Plus : Reps' })[1]!)
    await userEvent.click(await bouton('Valider la série 1'))
    await bouton('Valider la série 2')
    expect(await duJour()).toMatchObject([
      { exerciceId: 'exo', charge: 50, reps: 5, ordre: 1 },
      { exerciceId: 'saut', reps: 4, ordre: 2 },
    ])
    await userEvent.click(await bouton('Annuler'))
    await bouton('Valider la série 1')
    expect(await duJour()).toHaveLength(0)
  })

  it('superset : une charge manquante bloque toute la série, et l’exercice est nommé', async () => {
    await base.exercices.add(exercice({ id: 'rowing', nom: 'Rowing' }))
    const prevus = (await base.modeles.get('m'))!.exercices
    await base.modeles.update('m', { exercices: prevus.with(1, { ...prevus[1]!, exerciceId: 'rowing' }) })
    await demarrer()
    await userEvent.click(await bouton('Valider la série 1'))
    await screen.findByText("Indique d'abord la charge : Rowing")
    expect(await duJour()).toHaveLength(0)
  })

  it('un superset se crée et se défait pendant la séance', async () => {
    await separer()
    await demarrer()
    for (const titre of ['A1 Squat', 'Squat']) {
      await userEvent.click(await bouton(/Liste$/))
      await userEvent.click(await bouton('Modifier Squat'))
      await userEvent.click(await bouton('Superset avec le suivant'))
      await userEvent.click(await bouton('Fermer'))
      await screen.findByRole('heading', { name: titre })
    }
  })

  it('échauffement : une étape au départ, validée une seule fois, même après fermeture', async () => {
    await base.modeles.update('m', { rappel: '3 min de vélo\n10 squats lents' })
    render(<App base={base} />)
    await userEvent.dblClick(await bouton('Commencer Jambes'))
    await screen.findByRole('heading', { name: 'Échauffement' })
    await userEvent.click(await bouton("Valider l'échauffement")) // trop tôt : c'est un rebond du doigt
    rebondPasse()
    expect(screen.getAllByRole('listitem').map((e) => e.textContent)).toEqual(['3 min de vélo', '10 squats lents'])

    await userEvent.dblClick(await bouton("Valider l'échauffement"))
    await bouton('Valider la série 1')
    await attendre(50)
    expect(await duJour()).toHaveLength(0) // le second appui n'a pas validé une série par erreur
    expect(screen.queryByText(/chauffement/)).toBeNull()

    cleanup()
    render(<App base={base} />)
    await bouton('Valider la série 1')
    expect(screen.queryByText(/chauffement/)).toBeNull()
  })

  it('départ : se tromper de séance ne laisse aucune trace', async () => {
    await ouvrir()
    await userEvent.click(await bouton('Quitter'))
    await bouton('Commencer Jambes')
    expect(await base.seances.count()).toBe(1)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('les consignes sont ouvertes la première fois, fermées ensuite', async () => {
    await separer()
    await demarrer()
    await screen.findByRole('heading', { name: 'Squat' })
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
    await screen.findByText('reps, côté gauche')
    await userEvent.click(await bouton('Valider la série 1'))
    rebondPasse()
    await userEvent.click(await bouton('Valider la série 1, droite'))
    await bouton('Valider la série 2')
    expect((await duJour()).map((s) => [s.exerciceId, s.cote])).toEqual([['exo', 'gauche'], ['saut', undefined], ['exo', 'droite']])
  })

  it('un double appui involontaire ne note qu’une fois', async () => {
    await demarrer()
    await userEvent.dblClick(await bouton('Valider la série 1'))
    await bouton('Valider la série 2')
    await attendre(50)
    expect(await duJour()).toHaveLength(2)
  })

  it('fermer l’app en pleine séance ne perd rien et reprend au bon exercice', async () => {
    await demarrer()
    await userEvent.click(await bouton('Valider la série 1'))
    await bouton('Valider la série 2')
    cleanup()
    base.close()
    base = new BaseCran()
    render(<App base={base} />)
    await bouton('Valider la série 2')
    expect(await duJour()).toHaveLength(2)
  })

  it('corriger ou supprimer une série : 2 appuis, avec annulation', async () => {
    await demarrer()
    await userEvent.click(await bouton('Valider la série 1'))

    await userEvent.click(await bouton(/^Série 1.*50 kg/))
    await userEvent.click(await bouton('Plus : Charge'))
    await waitFor(async () => expect((await duJour())[0]!.charge).toBe(52.5))
    await userEvent.click(await bouton('Annuler'))
    await waitFor(async () => expect((await duJour())[0]!.charge).toBe(50))

    await userEvent.click(await bouton(/^Série 1.*50 kg/))
    await userEvent.click(await bouton('Supprimer la série'))
    await bouton('Valider la série 1') // seul Squat est à refaire
    expect(await duJour()).toMatchObject([{ exerciceId: 'saut' }])
    await userEvent.click(await bouton('Annuler'))
    await bouton('Valider la série 2')
    expect(await duJour()).toHaveLength(2)
  })

  it('saisie au clavier avec une virgule', async () => {
    await demarrer()
    const charge = screen.getByRole('textbox', { name: 'Charge' })
    await userEvent.clear(charge)
    await userEvent.type(charge, '52,5')
    await userEvent.click(await bouton('Valider la série 1'))
    await screen.findByText('Record : Squat, 52,5 kg x 5')
    expect((await duJour())[0]!.charge).toBe(52.5)
  })

  it('séance complète jusqu’à la fin', async () => {
    await demarrer()
    await userEvent.click(screen.getAllByRole('button', { name: 'Plus : Reps' })[0]!)
    for (const nom of ['Valider la série 1', 'Valider la série 2', 'Terminer la séance']) {
      await userEvent.click(await bouton(nom))
      rebondPasse()
    }
    // La page de fin résume, sans rien terminer tant qu'on ne valide pas.
    await screen.findByRole('heading', { name: 'Bien joué !' })
    expect(screen.getByText('séries').parentElement!.textContent).toBe('4séries')
    expect(screen.getByText('+1 rep')).toBeDefined() // Squat : 6 et 4 reps, contre 5 et 4
    expect(await base.seances.filter((s) => !s.terminee).count()).toBe(1)
    await userEvent.click(await bouton('Enregistrer la séance'))
    await screen.findByText('Séance enregistrée.')
    expect(await base.seances.filter((s) => !s.terminee).count()).toBe(0)
  }, 10_000)
})

describe('Quitter une séance', () => {
  const commencer = async () => {
    await demarrer()
    await userEvent.click(await bouton('Valider la série 1'))
    await bouton('Valider la série 2')
    await userEvent.click(await bouton('Quitter'))
  }

  it('sans aucune série : retour direct au choix, sans trace', async () => {
    await demarrer()
    await userEvent.click(await bouton('Quitter'))
    await bouton('Commencer Jambes')
    expect(await base.seances.count()).toBe(1)
  })

  it('continuer, ou faire une pause et reprendre au même endroit', async () => {
    await commencer()
    await userEvent.click(await bouton('Continuer la séance'))
    await userEvent.click(await bouton('Quitter'))
    await userEvent.click(await bouton(/^Faire une pause/))
    await screen.findByText('Séance en pause : Jambes.')
    expect(screen.queryByRole('button', { name: /Jambes/ })).toBeNull() // une seule séance à la fois
    await userEvent.click(await bouton('Reprendre la séance'))
    await bouton('Valider la série 2')
    expect(await duJour()).toHaveLength(2)
  })

  it('abandonner efface la séance ; annuler la rend telle quelle', async () => {
    await commencer()
    const avant = await duJour()
    await userEvent.click(await bouton(/^Abandonner/))
    await screen.findByText('Séance abandonnée.')
    expect([await base.seances.count(), (await duJour()).length]).toEqual([1, 0])

    await userEvent.click(await bouton('Annuler'))
    await bouton('Valider la série 2')
    expect(await duJour()).toEqual(avant)
  })
})

describe('Heures de la séance', () => {
  const nouvelle = async () => (await base.seances.toArray()).find((s) => s.id !== J)!
  const heure = (nom: string) => screen.findByLabelText(nom)

  /** Commence, note une série, puis ouvre la page de fin. */
  async function jusquaLaFin() {
    await userEvent.click(await bouton('Commencer la séance'))
    rebondPasse()
    await userEvent.click(await bouton('Valider la série 1'))
    await bouton('Valider la série 2')
    await userEvent.click(await bouton('Quitter'))
    await userEvent.click(await bouton('Terminer la séance'))
    rebondPasse()
  }

  it('rien n’est noté tout seul : sans choix, pas d’heure ni de durée', async () => {
    await ouvrir()
    await jusquaLaFin()
    expect(screen.getByText('durée').parentElement!.textContent).toBe('–durée')
    await userEvent.click(await bouton('Enregistrer la séance'))
    await screen.findByText('Séance enregistrée.')
    const { heureDebut, heureFin, terminee } = await nouvelle()
    expect([heureDebut, heureFin, terminee]).toEqual([undefined, undefined, true])
  })

  it('arrivée choisie au départ, fin choisie à la fin : la durée en découle', async () => {
    await ouvrir()
    fireEvent.change(await heure("Heure d'arrivée"), { target: { value: '18:05' } })
    await waitFor(async () => expect((await nouvelle()).heureDebut).toBe('18:05'))
    await jusquaLaFin()
    fireEvent.change(await heure('Fin'), { target: { value: '19:12' } })
    await screen.findByText('1 h 07')
    expect(await nouvelle()).toMatchObject({ heureDebut: '18:05', heureFin: '19:12', terminee: false })

    await userEvent.click(await bouton('Revenir à la séance'))
    await bouton('Valider la série 2') // rien n'était encore terminé
  })

  it('« Maintenant » remplit l’heure en un appui', async () => {
    await ouvrir()
    await userEvent.click(await bouton("Heure d'arrivée : maintenant"))
    await waitFor(async () => expect((await nouvelle()).heureDebut).toMatch(/^\d\d:\d\d$/))
    await waitFor(() => expect(screen.queryByRole('button', { name: /maintenant/ })).toBeNull())
  })
})

describe('Modifier la séance en cours', () => {
  const prevus = async () => (await base.modeles.get('m'))!.exercices.map((e) => [e.exerciceId, e.series])
  const finir = async () => {
    rebondPasse()
    await userEvent.click(await bouton('Quitter'))
    await userEvent.click(await bouton('Terminer la séance'))
    await screen.findByRole('heading', { name: 'Bien joué !' })
  }

  it('changer le nombre de séries ne touche au programme que si on le demande, et s’annule', async () => {
    await demarrer()
    await userEvent.click(await bouton('Valider la série 1'))
    await userEvent.click(await bouton(/Liste$/))
    await userEvent.click(await bouton('Modifier Squat'))
    await userEvent.click(await bouton('Plus : Séries, Squat'))
    await screen.findByText('reste 2')
    await userEvent.click(await bouton('Fermer'))
    await finir()
    await screen.findByText('Séance modifiée.')
    expect(await prevus()).toEqual([['exo', 2], ['saut', 2]])

    await userEvent.click(await bouton('Garder pour la suite'))
    await screen.findByText('Programme mis à jour.')
    expect(await prevus()).toEqual([['exo', 3], ['saut', 2]])
    await userEvent.click(await bouton('Annuler'))
    await screen.findByText('Séance modifiée.')
    expect(await prevus()).toEqual([['exo', 2], ['saut', 2]])
  })

  it('sans changement, la page de fin n’en parle pas', async () => {
    await demarrer()
    await userEvent.click(await bouton('Valider la série 1'))
    await bouton('Valider la série 2')
    await finir()
    expect(screen.queryByText('Séance modifiée.')).toBeNull()
  })

  it('un objectif atteint s’annonce une seule fois', async () => {
    await base.exercices.update('exo', { objectif: { charge: 52.5, quantite: 5 } })
    await separer()
    await demarrer()
    await userEvent.click(await bouton('Plus : Charge'))
    await userEvent.click(await bouton('Valider la série 1'))
    await screen.findByText(/^Objectif atteint : 52,5 kg x 5$/)
    rebondPasse()
    await userEvent.click(await bouton('Plus : Reps'))
    await userEvent.click(await bouton('Valider la série 2'))
    await screen.findByText('Série 2 enregistrée')
    expect(screen.queryByText(/Objectif atteint/)).toBeNull()
  })
})

describe('« Changer » sur l’exercice', () => {
  const listeDuJour = async () => (await base.seances.toArray()).find((s) => s.id !== J)!.exercices

  it('passer en 2 appuis mène à l’exercice suivant ; annuler ramène à celui d’avant', async () => {
    await separer()
    await demarrer()
    await userEvent.click(await bouton('Changer Squat'))
    await userEvent.click(await bouton('Passer cet exercice'))
    await screen.findByRole('heading', { name: 'Saut' })
    await screen.findByText('Passé : Squat')
    await waitFor(async () => expect(await listeDuJour()).toMatchObject([{ passe: true }, { exerciceId: 'saut' }]))

    await userEvent.click(await bouton('Annuler'))
    await screen.findByRole('heading', { name: 'Squat' })
    await bouton('Valider la série 1')
    expect((await listeDuJour())[0]!.passe).toBeUndefined()
  })

  it('dans un superset, passer un exercice laisse l’autre à l’écran, et il se reprend en 1 appui', async () => {
    await demarrer()
    await userEvent.click(await bouton('Changer Saut'))
    await userEvent.click(await bouton('Passer cet exercice'))
    await screen.findByText("Exercice passé aujourd'hui.")
    await screen.findByRole('heading', { name: 'A1 Squat' })
    await userEvent.click(await bouton('Reprendre Saut'))
    await bouton('Changer Saut')
    expect((await listeDuJour())[1]!.passe).toBe(false)
  })

  it('remplacer propose d’abord les exercices proches, et ne garde que les séries qui restent', async () => {
    await base.exercices.update('exo', { groupe: 'quadriceps' })
    await base.exercices.add(exercice({ id: 'hack', nom: 'Hack squat', groupe: 'quadriceps', typeCharge: 'machine' }))
    await separer()
    await demarrer()
    await userEvent.click(await bouton('Valider la série 1'))
    await bouton('Valider la série 2')
    await userEvent.click(await bouton('Changer Squat'))
    const proches = (await screen.findByRole('heading', { name: 'Exercices proches' })).parentElement!
    expect(proches.querySelector('button')!.textContent).toBe('Hack squat')

    await userEvent.click(await bouton('Hack squat'))
    await screen.findByRole('heading', { name: 'Hack squat' })
    await screen.findByText('Remplacé : Squat')
    await waitFor(async () =>
      expect(await listeDuJour()).toMatchObject([
        { exerciceId: 'exo', passe: true, remplacePar: 'hack' },
        { exerciceId: 'hack', series: 1 },
        { exerciceId: 'saut' },
      ]),
    )
    expect(await duJour()).toHaveLength(1) // la série de squat est toujours là
  })

  it('fermer sans choisir revient à l’exercice, et le bouton disparaît quand tout est fait', async () => {
    await separer()
    await demarrer()
    await userEvent.click(await bouton('Changer Squat'))
    await userEvent.click(await bouton('Fermer'))
    await userEvent.click(await bouton('Valider la série 1'))
    rebondPasse()
    await userEvent.click(await bouton('Valider la série 2'))
    await bouton(/^Exercice suivant Saut/)
    expect(screen.queryByRole('button', { name: 'Changer Squat' })).toBeNull()
  })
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
    await bouton('Commencer Lundi dos')
    expect(screen.queryByRole('button', { name: 'Jambes' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Séance vide' })).toBeNull()
    await bouton('Créer une séance') // toujours visible

    await userEvent.click(await bouton('Autres choix'))
    for (const nom of ['Jambes', 'Jeudi bras', 'Séance vide']) expect(await bouton(nom)).toBeDefined()
  })

  it('une séance créée un jour déjà prévu se voit tout de suite', async () => {
    vi.setSystemTime(new Date(2026, 0, 12)) // un lundi
    render(<App base={base} />)
    await userEvent.click(await bouton('Créer une séance'))
    await userEvent.type(await screen.findByRole('textbox', { name: 'Nom de la séance' }), 'Gainage')
    await userEvent.click(await bouton('Terminé'))
    await bouton('Gainage')
  })

  it('un jour sans séance prévue, toutes les séances restent visibles', async () => {
    vi.setSystemTime(new Date(2026, 0, 16)) // un vendredi
    render(<App base={base} />)
    for (const nom of ['Jambes', 'Lundi dos', 'Jeudi bras']) expect(await bouton(nom)).toBeDefined()
  })
})
