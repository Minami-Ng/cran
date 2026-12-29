import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { NOMS_FAMILLES, avecMajuscule } from '../modele/groupes'
import type { Exercice } from '../modele/types'
import { chercher } from '../seance/recherche'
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

/** En dessous, la liste se parcourt d'un coup d'œil : le filtre par muscle ne ferait qu'encombrer. */
const FILTRE_A_PARTIR_DE = 15

/** Chercher un exercice, ou le créer s'il n'existe pas encore. */
export function ChoixExercice({ base, titre, exercices, onChoix, onCree = onChoix, onFermer }: Props) {
  const [recherche, setRecherche] = useState('')
  const [famille, setFamille] = useState<string | null>(null)
  const [creation, setCreation] = useState(false)
  const trouves = chercher(exercices, recherche, famille)

  if (creation) {
    return (
      <FormulaireExercice
        base={base}
        nomInitial={recherche.trim()}
        onEnregistre={(exercice) => {
          setCreation(false)
          setRecherche('')
          setFamille(null)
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
      {exercices.length >= FILTRE_A_PARTIR_DE && (
        <div className="puces filtres" role="group" aria-label="Filtrer par muscle">
          {NOMS_FAMILLES.map((nom) => (
            <button key={nom} aria-pressed={famille === nom} onClick={() => setFamille(famille === nom ? null : nom)}>
              {avecMajuscule(nom)}
            </button>
          ))}
        </div>
      )}
      {/* La clé remonte la liste en haut à chaque changement de filtre. */}
      <div key={famille} className="defile pile serree">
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
