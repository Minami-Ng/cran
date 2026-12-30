import { useState } from 'react'
import { dateDuJour } from '../calculs/dates'
import type { DateJour } from '../modele/types'
import { problemeDate } from '../modele/validation'

interface Props {
  valeur: DateJour
  /** Appelé seulement avec une date correcte, au plus tard aujourd'hui. */
  onChange: (date: DateJour) => void
}

export function ChampDate({ valeur, onChange }: Props) {
  // Texte en cours de modification ; null quand le champ montre la valeur enregistrée.
  const [texte, setTexte] = useState<string | null>(null)
  const aujourdhui = dateDuJour()
  const probleme = texte === null ? null : problemeDate(texte, aujourdhui)

  return (
    <label className="pile serree">
      <span>Date</span>
      <input
        className="champ"
        type="date"
        max={aujourdhui}
        value={texte ?? valeur}
        onChange={(e) => {
          setTexte(e.target.value)
          if (!problemeDate(e.target.value, aujourdhui)) onChange(e.target.value)
        }}
        onBlur={() => setTexte(null)}
      />
      {probleme && <span className="alerte petit">{probleme}</span>}
    </label>
  )
}
