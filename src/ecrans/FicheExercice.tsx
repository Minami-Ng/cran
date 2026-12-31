import { useState } from 'react'
import { REPS_MAX } from '../calculs/estimation'
import { formaterDate, resumerSeries } from '../calculs/format'
import { nomIndicateur, tableauRecords, texteEcart, texteLest, textePourcent, texteReference, texteValeur } from '../calculs/libelles'
import { meilleurPoint, plusBasEstMieux } from '../calculs/progression'
import type { Suivi } from '../calculs/suivi'
import { Courbe } from '../composants/Courbe'
import type { DateJour, Exercice, Reference } from '../modele/types'
import { TYPES_CHARGE } from '../modele/typesCharge'

interface Props {
  exercice: Exercice
  /** Absent si l'exercice n'a encore jamais été fait dans une séance terminée. */
  suivi: Suivi | undefined
  references: Reference[]
  aujourdhui: DateJour
  onFermer: () => void
}

/** Tout ce qu'il faut pour voir si l'on progresse sur un exercice. */
export function FicheExercice({ exercice, suivi, references, aujourdhui, onFermer }: Props) {
  return (
    <section className="feuille" role="dialog" aria-label={exercice.nom}>
      <header>
        <h2>{exercice.nom}</h2>
        <button onClick={onFermer}>Fermer</button>
      </header>
      <div className="defile pile">
        {suivi ? (
          <Chiffres suivi={suivi} aujourdhui={aujourdhui} />
        ) : (
          <p className="discret">Pas encore de séance terminée avec cet exercice.</p>
        )}
        {references.length > 0 && (
          <section className="pile serree">
            <h3>Anciens records, sans date</h3>
            {references.map((r) => (
              <p key={r.id} className="info-reference">
                <span>{texteReference(exercice, r)}</span>
                <span className="discret">{r.source}</span>
              </p>
            ))}
            <p className="discret petit">Pour mémoire : ils ne comptent ni dans la courbe, ni dans les records.</p>
          </section>
        )}
      </div>
    </section>
  )
}

function Chiffres({ suivi, aujourdhui }: { suivi: Suivi; aujourdhui: DateJour }) {
  const { exercice, seances, series, derniere, courbes } = suivi
  const type = TYPES_CHARGE[exercice.typeCharge]
  const [indicateur, setIndicateur] = useState(suivi.indicateur)
  const { points, evolution } = courbes.find((c) => c.indicateur === indicateur) ?? courbes[0]!
  const meilleur = meilleurPoint(points, plusBasEstMieux(exercice, indicateur))
  const records = tableauRecords(exercice, seances, series)
  const avecPoint = new Set(points.map((p) => p.seanceId))
  const nonEstimees = new Set(
    series.filter((s) => (s.reps ?? 0) > REPS_MAX && !avecPoint.has(s.seanceId)).map((s) => s.seanceId),
  ).size
  const date = (d: DateJour) => formaterDate(d, aujourdhui)

  return (
    <>
      <section>
        <h3>Dernière séance</h3>
        <p className="derniere">
          {date(derniere.date)} : {resumerSeries(exercice, derniere.series)}
        </p>
      </section>

      <div className="puces" role="group" aria-label="Choisir la courbe">
        {courbes.map((c) => (
          <button key={c.indicateur} aria-pressed={c.indicateur === indicateur} onClick={() => setIndicateur(c.indicateur)}>
            {nomIndicateur(exercice, c.indicateur)}
          </button>
        ))}
      </div>

      {meilleur ? (
        <>
          <div className="tuiles">
            <div className="carte">
              <h3>{indicateur === 'estimation' ? 'Meilleur 1RM estimé' : 'Meilleur'}</h3>
              <p className="chiffre">{texteValeur(exercice, indicateur, { ...meilleur, lest: undefined })}</p>
              <p className="discret petit">
                {meilleur.lest ? `${texteLest(meilleur.lest)}, ` : ''}
                le {date(meilleur.date)}
                {meilleur.approximatif && ', poids approximatif'}
              </p>
            </div>
            <div className="carte">
              <h3>Sur 3 mois</h3>
              {evolution ? (
                <>
                  <p className={evolution.sens === 'mieux' ? 'chiffre mieux' : 'chiffre'}>
                    {evolution.sens === 'stable' ? 'Stable' : texteEcart(exercice, indicateur, evolution)}
                  </p>
                  {evolution.sens !== 'stable' && evolution.pourcent !== null && <p>{textePourcent(evolution)}</p>}
                  <p className="discret petit">
                    du {date(evolution.de.date)} au {date(evolution.a.date)}
                  </p>
                </>
              ) : (
                <p className="discret petit">Pas encore assez de séances sur cette période.</p>
              )}
            </div>
          </div>
          {/* La clé replace la lecture sur la dernière séance quand on change de courbe. */}
          <Courbe key={indicateur} exercice={exercice} indicateur={indicateur} points={points} />
        </>
      ) : (
        <p className="carte discret">
          {indicateur === 'estimation'
            ? `Pas de 1RM estimé : il se calcule sur des séries de 1 à 10 reps avec une charge${
                exercice.typeCharge === 'poids-du-corps' ? ', et il faut une pesée (Réglages, Poids du corps)' : ''
              }.`
            : 'Aucune charge notée pour cet exercice.'}
        </p>
      )}

      {records.length > 0 && (
        <table className="records">
          <caption>Records</caption>
          <tbody>
            {records.map((r) => (
              <tr key={r.nom}>
                <th scope="row">{r.nom}</th>
                <td>{r.valeur}</td>
                <td className="discret">{date(r.date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {(type.convention || indicateur === 'estimation') && (
        <details className="discret">
          <summary>Comprendre ces chiffres</summary>
          <div className="pile serree">
            {indicateur === 'estimation' && (
              <p>
                1RM estimé : la charge que tu pourrais soulever une seule fois, calculée d'après tes séries de 10 reps
                au plus. Un tempo lent, ou une série arrêtée loin de l'échec, donne un résultat trop bas.
                {nonEstimees > 0 &&
                  ` Sans point sur la courbe : ${nonEstimees} séance${nonEstimees > 1 ? 's' : ''} avec une série plus longue.`}
              </p>
            )}
            {type.convention && (
              <p>
                {type.nom} : {type.convention}.
                {type.memeMachine && ' Les charges ne se comparent que sur la même machine.'}
              </p>
            )}
          </div>
        </details>
      )}

      {points.length > 1 && (
        <details>
          <summary>Toutes les valeurs de la courbe</summary>
          <table className="records">
            <tbody>
              {points.toReversed().map((p) => (
                <tr key={p.seanceId}>
                  <th scope="row">{date(p.date)}</th>
                  <td>{texteValeur(exercice, indicateur, p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </>
  )
}
