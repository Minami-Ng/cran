import { useRef } from 'react'
import type { Heure, Seance } from '../modele/types'
import { ChampHeure } from './ChampHeure'
import { Dash } from './Dash'
import { DELAI_ANTI_REBOND } from './Series'

interface Props {
  seance: Seance
  onArrivee: (heure: Heure | undefined) => void
  onCommencer: () => void
  onChanger: () => void
}

/** Première page d'une séance : heure d'arrivée et échauffement. Une fois validée, elle ne revient pas. */
export function Depart({ seance, onArrivee, onCommencer, onChanger }: Props) {
  const ouvertA = useRef(performance.now())
  const etapes = (seance.rappel ?? '').split('\n').filter((etape) => etape.trim())
  return (
    <main className="ecran">
      <div className="defile pile">
        <h1>{seance.nom}</h1>
        <ChampHeure nom="Heure d'arrivée" valeur={seance.heureDebut} maintenant onChange={onArrivee} />
        {etapes.length > 0 ? (
          <section className="carte">
            <h2>Échauffement</h2>
            <ul className="etapes">
              {etapes.map((etape, i) => (
                <li key={i}>{etape}</li>
              ))}
            </ul>
          </section>
        ) : (
          <Dash scene="echauffement" />
        )}
      </div>
      <div className="bas pile">
        <button className="lien discret" onClick={onChanger}>
          Changer de séance
        </button>
        <button
          className="principal"
          onClick={() => {
            // Le bouton apparaît sous le doigt qui vient de choisir la séance : un rebond ne compte pas.
            if (performance.now() - ouvertA.current >= DELAI_ANTI_REBOND) onCommencer()
          }}
        >
          {etapes.length > 0 ? "Valider l'échauffement" : 'Commencer la séance'}
        </button>
      </div>
    </main>
  )
}
