import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { horsDeMaListe } from '../modele/bibliotheque'
import { NOMS_FAMILLES, avecMajuscule, familleDe, type Famille } from '../modele/groupes'
import type { Exercice } from '../modele/types'
import { chercher } from '../seance/recherche'
import { Filtres } from './Filtres'
import { FormulaireExercice } from './FormulaireExercice'
import { Icone } from './Icone'

interface Props {
  base: BaseCran
  titre: string
  /** Mes exercices. Ceux de la bibliothèque s'y ajoutent, sans doublon. */
  exercices: Exercice[]
  /** L'exercice choisi existe toujours dans la base. */
  onChoix: (exercice: Exercice) => void
  /** Après une création. Par défaut, l'exercice créé est choisi. */
  onCree?: (exercice: Exercice) => void
  /** Montre un exercice de la bibliothèque sans l'ajouter. Par défaut, il est ajouté et choisi. */
  onApercu?: (exercice: Exercice) => void
  onFermer: () => void
}

const FILTRES = NOMS_FAMILLES.map((f) => ({ valeur: f, nom: avecMajuscule(f) }))

/** Chercher un exercice parmi les siens et la bibliothèque, ou le créer s'il n'existe pas encore. */
export function ChoixExercice({ base, titre, exercices, onChoix, onCree = onChoix, onApercu, onFermer }: Props) {
  const [recherche, setRecherche] = useState('')
  const [famille, setFamille] = useState<Famille | null>(null)
  const [creation, setCreation] = useState(false)
  const nouveaux = new Set(horsDeMaListe(exercices))
  const trouves = chercher([...exercices, ...nouveaux], recherche, famille)
  // Rangés par muscle quand on parcourt ; une recherche ou un filtre donne une seule liste, plus directe.
  const sections =
    recherche.trim() || famille
      ? [{ titre: null, liste: trouves }]
      : [...NOMS_FAMILLES, null].map((f) => ({
          titre: f ? avecMajuscule(f) : 'Autres',
          liste: trouves.filter((e) => familleDe(e.groupe) === f),
        }))

  async function choisir(exercice: Exercice) {
    if (!nouveaux.has(exercice)) onChoix(exercice)
    else if (onApercu) onApercu(exercice)
    else {
      await base.exercices.put(exercice)
      onChoix(exercice)
    }
  }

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
      <Filtres nom="Filtrer par muscle" choix={FILTRES} actif={famille} onChange={setFamille} />
      {/* La clé remonte la liste en haut à chaque changement de filtre. */}
      <div key={famille} className="defile pile serree">
        {sections.map(
          ({ titre: nom, liste }) =>
            liste.length > 0 && (
              <section key={nom} className="pile serree">
                {nom && <h2 className="sous-titre">{nom}</h2>}
                {liste.map((e) => (
                  <button key={e.id} className="ligne" onClick={() => choisir(e)}>
                    {e.nom}
                    {onApercu && nouveaux.has(e) && <Icone nom="plus" taille={20} />}
                  </button>
                ))}
              </section>
            ),
        )}
        {trouves.length === 0 && <p className="discret">Aucun exercice trouvé.</p>}
      </div>
      <div className="bas pile">
        <button
          className={recherche.trim() && trouves.length === 0 ? 'principal' : undefined}
          onClick={() => setCreation(true)}
        >
          {recherche.trim() && trouves.length === 0 ? `Créer « ${recherche.trim()} »` : 'Créer un exercice'}
        </button>
      </div>
    </section>
  )
}
