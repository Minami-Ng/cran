import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { fixerObjectif } from '../base/programme'
import { formaterDate } from '../calculs/format'
import { etatObjectif, texteObjectif } from '../calculs/objectif'
import type { DateJour, Exercice, Seance, Serie } from '../modele/types'
import type { Saisie } from '../seance/preremplissage'
import { SaisieSerie } from './SaisieSerie'

/** Chemin parcouru. La phrase à côté dit la même chose avec des mots. */
export const Jauge = ({ part }: { part: number }) => (
  <span className="jauge" aria-hidden="true">
    <span style={{ width: `${Math.round(part * 100)}%` }} />
  </span>
)

/** L'objectif d'un exercice, sur sa fiche. */
export function CarteObjectif(props: {
  exercice: Exercice
  seances: Seance[]
  series: Serie[]
  aujourdhui: DateJour
  onModifier: () => void
}) {
  const { exercice, seances, series, aujourdhui, onModifier } = props
  const { objectif } = exercice
  if (!objectif) return <button onClick={onModifier}>Fixer un objectif</button>
  const etat = etatObjectif(exercice, objectif, seances, series)
  return (
    <section className="carte pile serree">
      <div className="rangee">
        <div>
          <h3 className="discret">Mon objectif</h3>
          <p className="chiffre">{texteObjectif(exercice, objectif)}</p>
        </div>
        <button onClick={onModifier}>{etat.atteintLe ? 'Viser plus haut' : 'Modifier'}</button>
      </div>
      {etat.part !== null && <Jauge part={etat.atteintLe ? 1 : etat.part} />}
      {etat.atteintLe ? (
        <p className="mieux">Atteint le {formaterDate(etat.atteintLe, aujourdhui)}.</p>
      ) : (
        <p className="discret">{etat.texte}</p>
      )}
    </section>
  )
}

/** L'objectif en une ligne, sous le nom de l'exercice. */
export function LigneObjectif({ exercice, seances, series }: { exercice: Exercice; seances: Seance[]; series: Serie[] }) {
  if (!exercice.objectif) return null
  const { atteintLe, part } = etatObjectif(exercice, exercice.objectif, seances, series)
  const texte = texteObjectif(exercice, exercice.objectif)
  return (
    <span className="petit objectif">
      {atteintLe ? <span className="mieux">Objectif atteint : {texte}</span> : <span>Objectif {texte}</span>}
      {!atteintLe && part !== null && <Jauge part={part} />}
    </span>
  )
}

interface Props {
  base: BaseCran
  exercice: Exercice
  /** Valeurs affichées d'abord : l'objectif actuel, sinon le niveau d'aujourd'hui. Jamais une suggestion. */
  initiale: Saisie
  onFermer: () => void
}

/** Choisir la série que l'on veut réussir un jour. */
export function ChoixObjectif({ base, exercice, initiale, onFermer }: Props) {
  const [saisie, setSaisie] = useState(initiale)
  const [erreur, setErreur] = useState('')

  async function enregistrer(objectif?: Saisie) {
    try {
      await fixerObjectif(base, exercice, objectif)
      onFermer()
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "L'enregistrement a échoué.")
    }
  }

  return (
    <section className="feuille" role="dialog" aria-label="Mon objectif">
      <header>
        <h2>Mon objectif</h2>
        <button onClick={onFermer}>Fermer</button>
      </header>
      <div className="defile pile">
        <h1>{exercice.nom}</h1>
        <p className="discret">La série que tu veux réussir un jour.</p>
      </div>
      <div className="bas pile">
        {erreur && (
          <p className="alerte" role="alert">
            {erreur}
          </p>
        )}
        {exercice.objectif && (
          <button className="lien danger" onClick={() => enregistrer()}>
            Retirer l'objectif
          </button>
        )}
        <SaisieSerie
          exercice={exercice}
          saisie={saisie}
          onChange={(nouvelle) => {
            setSaisie(nouvelle)
            setErreur('')
          }}
        />
        <button className="principal" onClick={() => enregistrer(saisie)}>
          Enregistrer l'objectif
        </button>
      </div>
    </section>
  )
}
