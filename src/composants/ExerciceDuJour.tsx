import type { ReactNode } from 'react'
import { formaterDate, resumerSeries } from '../calculs/format'
import type { DateJour, Exercice, ExerciceDeSeance, Serie } from '../modele/types'
import type { Performance } from '../seance/preremplissage'
import { GrilleSeries } from './Series'

interface Props {
  exercice: Exercice
  prevu: ExerciceDeSeance
  derniere: Performance | null
  /** Séries déjà notées aujourd'hui. */
  faites: Serie[]
  aujourdhui: DateJour
  /** « A1 », « A2 » : présent seulement dans un superset, où chaque exercice a sa carte. */
  repere?: string
  /** Série en cours de correction. */
  selection?: string
  onChoisir: (serie: Serie) => void
  /** Compteurs de charge et de reps, dans la carte d'un superset. */
  children?: ReactNode
}

/** Un exercice de la séance : cible, dernière fois, consignes et séries du jour. */
export function ExerciceDuJour(props: Props) {
  const { exercice, prevu, derniere, faites, aujourdhui, repere } = props
  const cible = texteCible(exercice, prevu)
  const fois = derniere
    ? `${formaterDate(derniere.date, aujourdhui)} : ${resumerSeries(exercice, derniere.series)}`
    : 'Première fois avec cet exercice'
  const consignes = textesConsignes(prevu)
  const suite = (
    <>
      {prevu.passe && <p className="discret">Exercice passé aujourd'hui.</p>}
      {props.children}
      <GrilleSeries exercice={exercice} series={faites} selection={props.selection} onChoisir={props.onChoisir} />
    </>
  )
  const paragraphes = consignes.map((texte) => <p key={texte}>{texte}</p>)

  if (repere) {
    // Dans un superset, la place manque : toucher la cible ouvre les consignes.
    const resume = (
      <>
        <span className="cible">{cible}</span>
        <span className="derniere">{fois}</span>
      </>
    )
    return (
      <section className="carte exercice">
        <h2>
          <span className="repere">{repere}</span> {exercice.nom}
        </h2>
        {consignes.length > 0 ? (
          <details>
            <summary className="resume">{resume}</summary>
            <div className="pile serree discret">{paragraphes}</div>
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
      <h1>{exercice.nom}</h1>
      <p className="cible">{cible}</p>
      <p className="derniere">{fois}</p>
      {consignes.length > 0 && (
        // Ouvert tant qu'on découvre l'exercice, à un appui ensuite.
        <details key={exercice.id} className="discret" open={!derniere && faites.length === 0}>
          <summary>Consignes</summary>
          <div className="pile serree">{paragraphes}</div>
        </details>
      )}
      {suite}
    </section>
  )
}

/** Exemple : « 3 séries de 3 à 5 reps · RIR 2 · tempo 3-1-1-0 ». */
function texteCible(exercice: Exercice, prevu: ExerciceDeSeance): string {
  const { series, cibleMin, cibleMax, effort, tempo } = prevu
  const quantite = cibleMin === cibleMax ? `${cibleMin}` : `${cibleMin} à ${cibleMax}`
  const unite = exercice.mesure === 'reps' ? 'reps' : 's'
  const cible = `${series} série${series > 1 ? 's' : ''} de ${quantite} ${unite}${exercice.parCote ? ' par côté' : ''}`
  return [cible, effort, tempo && `tempo ${tempo}`].filter(Boolean).join(' · ')
}

/** Consigne, puis RIR et tempo expliqués en une phrase chacun. */
function textesConsignes({ effort, tempo, consigne }: ExerciceDeSeance): string[] {
  const rir = effort?.match(/^RIR (\d)$/)?.[1]
  const phases = tempo?.match(/^(\d+)-(\d+)-(\d+)-(\d+)$/)
  return [
    consigne,
    rir && `RIR ${rir} : arrête-toi quand tu pourrais encore faire ${rir} reps, pas plus.`,
    phases &&
      `Tempo : ${phases[1]} s de descente, ${phases[2]} s de pause en bas, ${phases[3]} s de montée, ${phases[4]} s de pause en haut.`,
  ].filter((texte) => !!texte) as string[]
}
