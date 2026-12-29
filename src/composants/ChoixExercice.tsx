import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { simplifier } from '../calculs/texte'
import type { Exercice } from '../modele/types'
import { FormulaireExercice } from './FormulaireExercice'

interface Props {
  base: BaseCran
  titre: string
  exercices: Exercice[]
  onChoix: (exercice: Exercice) => void
  /** Après une création. Par défaut, l'exercice créé est choisi. */
  onCree?: (exercice: Exercice) => void
  onFermer: () => void
}

/** Chercher un exercice, ou le créer s'il n'existe pas encore. */
export function ChoixExercice({ base, titre, exercices, onChoix, onCree = onChoix, onFermer }: Props) {
  const [recherche, setRecherche] = useState('')
  const [creation, setCreation] = useState(false)
  const cherche = simplifier(recherche)
  const trouves = exercices
    .filter((e) => [e.nom, ...e.alias].some((nom) => simplifier(nom).includes(cherche)))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))

  if (creation) {
    return (
      <FormulaireExercice
        base={base}
        nomInitial={recherche.trim()}
        onEnregistre={(exercice) => {
          setCreation(false)
          setRecherche('')
          onCree(exercice)
        }}
        onFermer={() => setCreation(false)}
      />
    )
  }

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
      <div className="defile pile serree">
        {trouves.map((e) => (
          <button key={e.id} className="ligne" onClick={() => onChoix(e)}>
            {e.nom}
          </button>
        ))}
        {trouves.length === 0 && <p className="discret">Aucun exercice trouvé.</p>}
      </div>
      <div className="bas pile">
        <button onClick={() => setCreation(true)}>
          {recherche.trim() && trouves.length === 0 ? `Créer « ${recherche.trim()} »` : 'Créer un exercice'}
        </button>
      </div>
    </section>
  )
}
