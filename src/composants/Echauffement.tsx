import { useRef } from 'react'
import { DELAI_ANTI_REBOND } from './Series'

interface Props {
  seance: string
  /** Une étape par ligne. */
  etapes: string
  onFait: () => void
  onChanger: () => void
}

/** Première étape d'une séance. Une fois validée, elle ne revient pas. */
export function Echauffement({ seance, etapes, onFait, onChanger }: Props) {
  const ouvertA = useRef(performance.now())
  return (
    <main className="ecran">
      <div className="defile pile">
        <p className="discret">{seance}</p>
        <h1>Échauffement</h1>
        <ul className="etapes">
          {etapes
            .split('\n')
            .filter((etape) => etape.trim())
            .map((etape, i) => (
              <li key={i}>{etape}</li>
            ))}
        </ul>
      </div>
      <div className="bas pile">
        <button className="lien discret" onClick={onChanger}>
          Changer de séance
        </button>
        <button
          className="principal"
          onClick={() => {
            // Le bouton apparaît sous le doigt qui vient de choisir la séance : un rebond ne compte pas.
            if (performance.now() - ouvertA.current >= DELAI_ANTI_REBOND) onFait()
          }}
        >
          Échauffement fait
        </button>
      </div>
    </main>
  )
}
