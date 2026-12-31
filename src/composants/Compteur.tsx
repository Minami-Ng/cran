import { useState } from 'react'
import { formaterNombre } from '../calculs/format'

interface Props {
  nom: string
  valeur: number | undefined
  /** Sous le nombre : l'unité et ce qu'il faut noter, par exemple « kg par haltère ». */
  unite: string
  pas: number
  min: number
  entier?: boolean
  onChange: (valeur: number) => void
}

/** Une valeur modifiable par boutons - et +, ou au clavier numérique en touchant le nombre. */
export function Compteur({ nom, valeur, unite, pas, min, entier, onChange }: Props) {
  // Texte en cours de frappe ; null quand le champ n'est pas en cours de modification.
  const [texte, setTexte] = useState<string | null>(null)
  const affiche = texte ?? (valeur === undefined ? '' : formaterNombre(valeur))

  function ajuster(delta: number) {
    setTexte(null)
    onChange(Math.max(min, Math.round(((valeur ?? 0) + delta) * 100) / 100))
  }

  function saisir(nouveau: string) {
    setTexte(nouveau)
    const format = entier ? /^\d{1,4}$/ : /^\d{1,4}([.,]\d{1,2})?$/
    const nombre = Number(nouveau.replace(',', '.'))
    if (format.test(nouveau) && nombre >= min) onChange(nombre)
  }

  return (
    <div className="compteur">
      <button type="button" aria-label={`Moins : ${nom}`} onClick={() => ajuster(-pas)}>
        −
      </button>
      <label>
        <input
          aria-label={nom}
          inputMode={entier ? 'numeric' : 'decimal'}
          autoComplete="off"
          placeholder="?"
          value={affiche}
          onFocus={(e) => e.target.select()}
          onChange={(e) => saisir(e.target.value)}
          onBlur={() => setTexte(null)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <span className="unite">{unite}</span>
      </label>
      <button type="button" aria-label={`Plus : ${nom}`} onClick={() => ajuster(pas)}>
        +
      </button>
    </div>
  )
}
