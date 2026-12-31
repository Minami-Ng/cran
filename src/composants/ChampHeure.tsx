import type { Heure } from '../modele/types'

interface Props {
  nom: string
  valeur: Heure | undefined
  /** Vide quand l'heure est effacée. */
  onChange: (heure: Heure | undefined) => void
}

export function ChampHeure({ nom, valeur, onChange }: Props) {
  return (
    <label className="pile serree etendu">
      <span>{nom}</span>
      <input className="champ" type="time" value={valeur ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />
    </label>
  )
}
