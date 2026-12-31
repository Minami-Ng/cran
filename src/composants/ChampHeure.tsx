import { heureDe } from '../calculs/heures'
import type { Heure } from '../modele/types'

interface Props {
  nom: string
  valeur: Heure | undefined
  /** Propose « Maintenant » tant que rien n'est choisi. */
  maintenant?: boolean
  /** Vide quand l'heure est effacée. */
  onChange: (heure: Heure | undefined) => void
}

/** Une heure choisie à la main. L'app n'en remplit jamais une toute seule. */
export function ChampHeure({ nom, valeur, maintenant, onChange }: Props) {
  return (
    <div className="carte heure">
      <label>
        <span className="discret petit">{nom}</span>
        <span className="cadran">
          <input
            type="time"
            aria-label={nom}
            className={valeur ? undefined : 'vide'}
            value={valeur ?? ''}
            onChange={(e) => onChange(e.target.value || undefined)}
          />
          {!valeur && <span aria-hidden="true">Choisir</span>}
        </span>
      </label>
      {maintenant && !valeur && (
        <button aria-label={`${nom} : maintenant`} onClick={() => onChange(heureDe(Date.now()))}>
          Maintenant
        </button>
      )}
    </div>
  )
}
