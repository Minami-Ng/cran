import { useRef } from 'react'
import { texteCible } from '../calculs/libelles'
import type { Exercice, Heure, Seance } from '../modele/types'
import { ChampHeure } from './ChampHeure'
import { Icone } from './Icone'
import { DELAI_ANTI_REBOND } from './Series'

interface Props {
  seance: Seance
  exercices: Map<string, Exercice>
  onArrivee: (heure: Heure | undefined) => void
  onSansMatch: (sansMatch: boolean) => void
  onCommencer: () => void
  onQuitter: () => void
  onModifier: () => void
}

/**
 * Première page d'une séance : la quitter, la modifier, noter l'heure d'arrivée, s'échauffer, et voir ce qui est prévu.
 * Une fois validée, elle ne revient pas.
 */
export function Depart({ seance, exercices, onArrivee, onSansMatch, onCommencer, onQuitter, onModifier }: Props) {
  const ouvertA = useRef(performance.now())
  const etapes = (seance.rappel ?? '').split('\n').filter((etape) => etape.trim())
  const nomDe = (id: string) => exercices.get(id)?.nom ?? id
  const enPlus = seance.exercices.filter((e) => e.serieEnPlus)
  const sansMatch = enPlus.some((e) => e.serieAjoutee)
  return (
    <main className="ecran">
      <header className="rangee">
        <button onClick={onQuitter}>Quitter</button>
        <button className="avec-icone" onClick={onModifier}>
          <Icone nom="modifier" taille={20} /> Modifier
        </button>
      </header>
      <div className="defile pile">
        <h1>{seance.nom}</h1>
        <ChampHeure nom="Heure d'arrivée" valeur={seance.heureDebut} maintenant onChange={onArrivee} />
        {etapes.length > 0 && (
          <section className="carte">
            <h2>Échauffement</h2>
            <ul className="etapes">
              {etapes.map((etape, i) => (
                <li key={i}>{etape}</li>
              ))}
            </ul>
          </section>
        )}
        {enPlus.length > 0 && (
          <button className="ligne seance" aria-pressed={sansMatch} onClick={() => onSansMatch(!sansMatch)}>
            <span className="etendu">
              <span className="nom">Sans match : +1 série</span>{' '}
              <span className="discret petit">{enPlus.map((e) => nomDe(e.exerciceId)).join(', ')}</span>
            </span>
            {sansMatch && <Icone nom="fait" />}
          </button>
        )}
        {seance.exercices.length > 0 && (
          <section className="carte" aria-label="Au programme">
            <h2>Au programme</h2>
            <dl className="programme">
              {seance.exercices.map((e) => {
                const exercice = exercices.get(e.exerciceId)
                return (
                  <div key={e.exerciceId}>
                    <dt>{nomDe(e.exerciceId)}</dt>
                    <dd className="discret">{exercice && texteCible({ ...exercice, parCote: false }, { ...e, effort: undefined })}</dd>
                  </div>
                )
              })}
            </dl>
          </section>
        )}
      </div>
      <div className="bas pile">
        <button
          className="principal"
          onClick={() => {
            // Le bouton apparaît sous le doigt qui vient de choisir la séance : un rebond ne compte pas.
            if (performance.now() - ouvertA.current >= DELAI_ANTI_REBOND) onCommencer()
          }}
        >
          {etapes.length > 0 ? "Valider l'échauffement" : 'Commencer la séance'}
        </button>
      </div>
    </main>
  )
}
