import bond from '../images/bond.svg'
import competition from '../images/competition.svg'
import echauffement from '../images/echauffement.svg'
import etirement from '../images/etirement.svg'
import piste from '../images/piste.svg'
import podium from '../images/podium.svg'
import repos from '../images/repos.svg'
import type { Scene } from '../seance/dash'

const IMAGES: Record<Scene, string> = { bond, competition, echauffement, etirement, piste, podium, repos }

/**
 * Dash, le lièvre qui a perdu contre la tortue et qui s'entraîne pour la revanche. Présent aux moments calmes seulement :
 * accueil, fin de séance, pages encore vides. Jamais pendant une série.
 */
export function Dash({ scene, phrase }: { scene: Scene; phrase?: string }) {
  return (
    <figure className="dash">
      <img key={scene} className={scene === 'bond' ? 'elan' : undefined} src={IMAGES[scene]} alt="" />
      {phrase && <figcaption>{phrase}</figcaption>}
    </figure>
  )
}
