import { useState } from 'react'
import type { Exercice } from '../modele/types'

const simplifier = (texte: string) =>
  texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

interface Props {
  titre: string
  exercices: Exercice[]
  onChoix: (exercice: Exercice) => void
  onFermer: () => void
}

export function ChoixExercice({ titre, exercices, onChoix, onFermer }: Props) {
  const [recherche, setRecherche] = useState('')
  const cherche = simplifier(recherche.trim())
  const trouves = exercices
    .filter((e) => [e.nom, ...e.alias].some((nom) => simplifier(nom).includes(cherche)))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))

  return (
    <section className="feuille" role="dialog" aria-label={titre}>
      <header>
        <h2>{titre}</h2>
        <button onClick={onFermer}>Fermer</button>
      </header>
      <input
        className="champ"
        type="search"
        placeholder="Chercher un exercice"
        aria-label="Chercher un exercice"
        value={recherche}
        onChange={(e) => setRecherche(e.target.value)}
      />
      <div className="defile">
        {trouves.map((e) => (
          <button key={e.id} className="ligne" onClick={() => onChoix(e)}>
            {e.nom}
          </button>
        ))}
        {trouves.length === 0 && <p className="discret">Aucun exercice trouvé.</p>}
      </div>
    </section>
  )
}
