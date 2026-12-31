import type { ReactNode } from 'react'
import { resumerSeries } from '../calculs/format'
import { texteCible } from '../calculs/libelles'
import type { Exercice, ExerciceDeSeance, Serie } from '../modele/types'
import { parRang } from '../seance/deroulement'
import type { Performance } from '../seance/preremplissage'
import { GrilleSeries } from './Series'

interface Props {
  exercice: Exercice
  prevu: ExerciceDeSeance
  derniere: Performance | null
  /** Séries déjà notées aujourd'hui. */
  faites: Serie[]
  /** « A1 », « A2 » : présent seulement dans un superset, où chaque exercice a sa carte. */
  repere?: string
  /** Série en cours de correction. */
  selection?: string
  onChoisir: (serie: Serie) => void
  /** Remplacer ou passer l'exercice. Absent quand il n'y a plus rien à y faire. */
  onChanger?: () => void
  /** Dans un superset : reprendre un exercice passé. */
  onReprendre?: () => void
  /** Compteurs de charge et de reps, dans la carte d'un superset. */
  children?: ReactNode
}

/** Un exercice de la séance, réduit à l'essentiel : la cible, la dernière fois et les séries du jour. */
export function ExerciceDuJour(props: Props) {
  const { exercice, prevu, derniere, faites, repere } = props
  const consignes = textesConsignes(prevu).map((texte) => <p key={texte}>{texte}</p>)
  const resume = (
    <>
      <span className="cible">{texteCible(exercice, prevu)}</span>
      {derniere && (
        <span className="derniere">
          <span className="discret">Dernière fois</span> {resumerSeries(exercice, derniere.series)}
        </span>
      )}
    </>
  )
  const action = props.onChanger ? (
    <button aria-label={`Changer ${exercice.nom}`} onClick={props.onChanger}>
      Changer
    </button>
  ) : (
    props.onReprendre && (
      <button aria-label={`Reprendre ${exercice.nom}`} onClick={props.onReprendre}>
        Reprendre
      </button>
    )
  )
  const suite = (
    <>
      {prevu.passe && (
        <p className="discret">Exercice {prevu.remplacePar ? 'remplacé' : 'passé'} aujourd'hui.</p>
      )}
      {props.children}
      <GrilleSeries
        exercice={exercice}
        series={faites}
        // Dans un superset, les places qui restent sont montrées une seule fois, par le gros bouton.
        aVenir={repere || prevu.passe ? 0 : Math.max(0, prevu.series - parRang(faites).length)}
        selection={props.selection}
        onChoisir={props.onChoisir}
      />
    </>
  )

  if (repere) {
    // La place manque : toucher la cible ouvre les consignes.
    return (
      <section className="carte exercice">
        <h2>
          <span className="repere">{repere}</span> {exercice.nom}
        </h2>
        {action}
        {consignes.length > 0 ? (
          <details>
            <summary className="resume">{resume}</summary>
            <div className="pile serree discret">{consignes}</div>
          </details>
        ) : (
          <div className="resume">{resume}</div>
        )}
        {suite}
      </section>
    )
  }

  return (
    <section>
      <div className="rangee">
        <h1>{exercice.nom}</h1>
        {action}
      </div>
      <div className="entete">{resume}</div>
      {suite}
      {consignes.length > 0 && (
        // Ouvert tant qu'on découvre l'exercice, à un appui ensuite.
        <details key={exercice.id} className="discret" open={!derniere && faites.length === 0}>
          <summary>Consignes</summary>
          <div className="pile serree">{consignes}</div>
        </details>
      )}
    </section>
  )
}

/** Consigne, puis RIR et tempo expliqués en une phrase chacun. */
function textesConsignes({ effort, tempo, consigne }: ExerciceDeSeance): string[] {
  const rir = effort?.match(/^RIR (\d)$/)?.[1]
  const phases = tempo?.match(/^(\d+)-(\d+)-(\d+)-(\d+)$/)
  return [
    consigne,
    phases
      ? `Tempo ${tempo} : ${phases[1]} s de descente, ${phases[2]} s de pause en bas, ${phases[3]} s de montée, ${phases[4]} s de pause en haut.`
      : tempo && `Tempo : ${tempo}`,
    rir && `RIR ${rir} : arrête-toi quand tu pourrais encore faire ${rir} reps, pas plus.`,
  ].filter((texte) => !!texte) as string[]
}
