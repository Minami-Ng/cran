import { ecartEnJours } from '../calculs/dates'
import type { DateJour, ModeleSeance, Seance } from '../modele/types'
import { seancesDuJour, semaineOrganisee } from './duJour'

/** La préparation de Dash avance avec le nombre de séances terminées. Elle ne recule jamais, même après une pause. */
const ETAPES = [
  { nom: 'podium', des: 60, annonce: 'Dash monte sur le podium.' },
  { nom: 'competition', des: 24, annonce: 'Dash entre en compétition.' },
  { nom: 'piste', des: 6, annonce: 'Dash passe à la piste.' },
  { nom: 'echauffement', des: 0, annonce: '' },
] as const

export type Scene = (typeof ETAPES)[number]['nom'] | 'bond' | 'etirement' | 'repos'

/** Une phrase différente à chaque jour d'entraînement prévu. */
const TAQUINERIES = [
  "La tortue s'est entraînée aujourd'hui. Je dis ça, je dis rien.",
  "J'ai perdu une course à cause d'une sieste. Une seule fois.",
  "Le talent, j'ai essayé. La régularité marche mieux.",
  'La tortue ne saute jamais une séance. Remarque, elle ne saute pas.',
]
/** Au-delà, on ne taquine plus : une longue pause a souvent une bonne raison. */
const LONGUE_PAUSE = 14

const RECUPERATION = { scene: 'etirement', phrase: 'Séance faite. Maintenant, on récupère.' } as const

export const etapeDe = (terminees: number) => ETAPES.find((e) => terminees >= e.des)!

interface Situation {
  seances: Pick<Seance, 'date' | 'terminee'>[]
  modeles: Pick<ModeleSeance, 'nom' | 'jour'>[]
  aujourdhui: DateJour
  /** On vient d'enregistrer une séance. */
  vientDeFinir?: boolean
  /** Séance en pause ou abandonnée à l'instant : Dash se tait. */
  muet?: boolean
}

/** Ce que Dash fait et dit sur l'accueil. */
export function dashDuJour({ seances, modeles, aujourdhui, vientDeFinir, muet }: Situation): { scene: Scene; phrase?: string } {
  const terminees = seances.filter((s) => s.terminee)
  const etape = etapeDe(terminees.length)
  if (muet) return { scene: etape.nom }
  if (vientDeFinir) {
    // Le bond a déjà eu lieu sur la page de fin : ici, Dash s'étire, sauf s'il franchit une étape.
    const nouvelle = etape !== etapeDe(terminees.length - 1)
    return nouvelle ? { scene: etape.nom, phrase: etape.annonce } : RECUPERATION
  }

  const derniere = terminees.map((s) => s.date).sort().at(-1)
  const ecart = derniere === undefined ? undefined : ecartEnJours(derniere, aujourdhui)
  if (ecart === 0) return RECUPERATION

  const repos = semaineOrganisee(modeles) ? seancesDuJour(modeles, aujourdhui).length === 0 : ecart === 1
  if (repos) return { scene: 'repos', phrase: 'Jour de repos. Récupérer fait partie de la préparation.' }
  if (ecart === undefined) return { scene: etape.nom, phrase: 'Première séance. La tortue a déjà pris le départ.' }
  if (ecart > LONGUE_PAUSE) return { scene: etape.nom, phrase: 'Content de te revoir. On reprend en douceur.' }
  return { scene: etape.nom, phrase: TAQUINERIES[ecartEnJours('2026-01-01', aujourdhui) % TAQUINERIES.length] }
}
