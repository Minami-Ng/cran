import { useState } from 'react'
import type { Exercice, Seance } from '../modele/types'
import { reperes } from '../seance/deroulement'
import { Compteur } from './Compteur'
import { Icone } from './Icone'

interface Props {
  seance: Seance
  exercices: Map<string, Exercice>
  reste: number[]
  /** Exercices affichés en ce moment : un seul, ou un superset. */
  page: { debut: number; fin: number }
  onAller: (index: number) => void
  onFermer: () => void
  onDeplacer: (index: number, sens: -1 | 1) => void
  onPasser: (index: number) => void
  onRemplacer: (index: number) => void
  /** Change le nombre de séries prévues. */
  onSeries: (index: number, series: number) => void
  /** Crée ou défait un superset avec l'exercice suivant. */
  onEnchainer: (index: number) => void
  /** Vrai si l'exercice se note un côté après l'autre. */
  estSepare: (exerciceId: string) => boolean
  onSeparer: (exerciceId: string) => void
  onAjouter: () => void
  onTerminer: () => void
}

/** Vue d'ensemble de la séance : aller à un exercice, changer l'ordre, passer, remplacer, terminer. */
export function ListeExercices(props: Props) {
  const { seance, exercices, reste, page } = props
  const [ouvert, setOuvert] = useState<string | null>(null)
  const lettres = reperes(seance.exercices)

  return (
    <section className="feuille" role="dialog" aria-label="Exercices de la séance">
      <header>
        <h2>{seance.nom}</h2>
        <button onClick={props.onFermer}>Fermer</button>
      </header>
      <div className="defile pile serree">
        {seance.exercices.map((prevu, i) => {
          const nom = exercices.get(prevu.exerciceId)?.nom ?? prevu.exerciceId
          const etat = prevu.passe ? (prevu.remplacePar ? 'remplacé' : 'passé') : reste[i] === 0 ? 'fait' : `reste ${reste[i]}`
          return (
            <div key={prevu.exerciceId} className={lettres[i]!.length > 1 ? 'en-superset' : undefined}>
              <div className="rangee">
                <button
                  className="ligne etendu"
                  aria-current={i >= page.debut && i <= page.fin ? 'step' : undefined}
                  onClick={() => props.onAller(i)}
                >
                  <span>
                    <span className="repere">{lettres[i]}</span> {nom}
                  </span>
                  <span className={etat === 'fait' ? 'fini' : 'discret'}>
                    {etat === 'fait' && <Icone nom="fait" taille={18} />} {etat}
                  </span>
                </button>
                <button
                  aria-label={`Modifier ${nom}`}
                  aria-expanded={ouvert === prevu.exerciceId}
                  onClick={() => setOuvert(ouvert === prevu.exerciceId ? null : prevu.exerciceId)}
                >
                  ⋯
                </button>
              </div>
              {ouvert === prevu.exerciceId && (
                <div className="puces options">
                  {!prevu.passe && (
                    <Compteur
                      nom={`Séries, ${nom}`}
                      valeur={prevu.series}
                      unite={prevu.series > 1 ? 'séries' : 'série'}
                      pas={1}
                      // Ce qui est déjà noté reste noté.
                      min={Math.max(1, prevu.series - reste[i]!)}
                      entier
                      onChange={(series) => props.onSeries(i, series)}
                    />
                  )}
                  <button onClick={() => props.onDeplacer(i, -1)}>Monter</button>
                  <button onClick={() => props.onDeplacer(i, 1)}>Descendre</button>
                  <button onClick={() => props.onRemplacer(i)}>Remplacer</button>
                  <button onClick={() => props.onPasser(i)}>{prevu.passe ? 'Reprendre' : 'Passer'}</button>
                  {i < seance.exercices.length - 1 && (
                    <button aria-pressed={prevu.enchaineAvecSuivant === true} onClick={() => props.onEnchainer(i)}>
                      Superset avec le suivant
                    </button>
                  )}
                  {exercices.get(prevu.exerciceId)?.parCote && (
                    <button
                      aria-pressed={props.estSepare(prevu.exerciceId)}
                      onClick={() => props.onSeparer(prevu.exerciceId)}
                    >
                      Noter chaque côté
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="bas pile">
        <button onClick={props.onAjouter}>Ajouter un exercice</button>
        <button className={reste.every((r) => r === 0) ? 'principal' : undefined} onClick={props.onTerminer}>
          Terminer la séance
        </button>
      </div>
    </section>
  )
}
