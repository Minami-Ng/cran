import { useState, type ReactNode } from 'react'
import type { BaseCran } from '../base/base'
import { REPS_MAX } from '../calculs/estimation'
import { formaterDate, formaterNombre, resumerSeries } from '../calculs/format'
import {
  nomIndicateur,
  tableauRecords,
  texteCible,
  texteEcart,
  texteLest,
  textePourcent,
  texteReference,
  texteValeur,
} from '../calculs/libelles'
import { chargeComparable, meilleurPoint, plusBasEstMieux } from '../calculs/progression'
import type { Suivi } from '../calculs/suivi'
import { Courbe } from '../composants/Courbe'
import { CarteObjectif, ChoixObjectif } from '../composants/Objectif'
import type { DateJour, Exercice, ExercicePrevu, Reference, Serie } from '../modele/types'
import { TYPES_CHARGE } from '../modele/typesCharge'
import { ajouter } from '../seance/deroulement'
import { avecChargeParDefaut, type Saisie } from '../seance/preremplissage'

interface Props {
  base: BaseCran
  exercice: Exercice
  /** Absent si l'exercice n'a encore jamais été fait dans une séance terminée. */
  suivi: Suivi | undefined
  /** Ce que le programme prévoit pour cet exercice, s'il en fait partie. */
  prevu: ExercicePrevu | undefined
  references: Reference[]
  aujourdhui: DateJour
  onFermer: () => void
}

/** Tout ce qu'il faut pour voir si l'on progresse sur un exercice. */
export function FicheExercice({ base, exercice, suivi, prevu, references, aujourdhui, onFermer }: Props) {
  const [visee, setVisee] = useState(false)
  if (visee) {
    return (
      <ChoixObjectif
        base={base}
        exercice={exercice}
        initiale={exercice.objectif ?? niveauActuel(exercice, suivi, prevu)}
        onFermer={() => setVisee(false)}
      />
    )
  }
  const objectif = (
    <CarteObjectif
      exercice={exercice}
      seances={suivi?.seances ?? []}
      series={suivi?.series ?? []}
      aujourdhui={aujourdhui}
      onModifier={() => setVisee(true)}
    />
  )
  return (
    <section className="feuille" role="dialog" aria-label={exercice.nom}>
      <header>
        <h2>{exercice.nom}</h2>
        <button onClick={onFermer}>Fermer</button>
      </header>
      <div className="defile pile">
        {suivi ? (
          <Chiffres suivi={suivi} aujourdhui={aujourdhui} objectif={objectif} />
        ) : (
          <>
            {prevu && (
              <div className="carte">
                <h3 className="discret">Point de départ</h3>
                <p className="chiffre">
                  {prevu.chargeDepart
                    ? `${formaterNombre(prevu.chargeDepart)} ${TYPES_CHARGE[exercice.typeCharge].unite}`
                    : texteCible(exercice, prevu)}
                </p>
                {prevu.chargeDepart && <p className="discret">{texteCible(exercice, prevu)}</p>}
              </div>
            )}
            {objectif}
            <p className="discret">
              Ta courbe et tes records s'afficheront ici après une première séance avec cet exercice.
            </p>
          </>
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

/** Point de départ des compteurs quand on fixe un objectif : la meilleure série de la dernière fois, sinon le programme. */
function niveauActuel(exercice: Exercice, suivi: Suivi | undefined, prevu: ExercicePrevu | undefined): Saisie {
  if (suivi) {
    const signe = plusBasEstMieux(exercice, 'meilleure-charge') ? -1 : 1
    const niveau = (s: Serie) => signe * (chargeComparable(exercice, s) ?? 0)
    const quantite = (s: Serie) => s.reps ?? s.secondes ?? 0
    const meilleure = suivi.derniere.series.reduce((a, b) =>
      niveau(b) > niveau(a) || (niveau(b) === niveau(a) && quantite(b) > quantite(a)) ? b : a,
    )
    return avecChargeParDefaut(exercice, { charge: meilleure.charge, quantite: quantite(meilleure) })
  }
  const { chargeDepart, cibleMin } = prevu ?? ajouter([], 0, exercice)[0]!
  return avecChargeParDefaut(exercice, { charge: chargeDepart, quantite: cibleMin })
}

function Chiffres({ suivi, aujourdhui, objectif }: { suivi: Suivi; aujourdhui: DateJour; objectif: ReactNode }) {
  const { exercice, seances, series, derniere, courbes } = suivi
  const type = TYPES_CHARGE[exercice.typeCharge]
  const [indicateur, setIndicateur] = useState(suivi.indicateur)
  const { points, evolution, sur3Mois } = courbes.find((c) => c.indicateur === indicateur) ?? courbes[0]!
  const meilleur = meilleurPoint(points, plusBasEstMieux(exercice, indicateur))
  const records = tableauRecords(exercice, seances, series)
  const avecPoint = new Set(points.map((p) => p.seanceId))
  const nonEstimees = new Set(
    series.filter((s) => (s.reps ?? 0) > REPS_MAX && !avecPoint.has(s.seanceId)).map((s) => s.seanceId),
  ).size
  const date = (d: DateJour) => formaterDate(d, aujourdhui)
  const parSeance = Map.groupBy(
    series.toSorted((a, b) => a.ordre - b.ordre),
    (s) => s.seanceId,
  )
  const passees = seances.toReversed().flatMap((seance) => {
    const siennes = parSeance.get(seance.id)
    return siennes ? [{ seance, siennes }] : []
  })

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
              <h3>{evolution && !sur3Mois ? "Depuis la séance d'avant" : 'Sur 3 mois'}</h3>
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
                <p className="discret petit">À partir de ta prochaine séance.</p>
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

      {objectif}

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

      {passees.length > 1 && (
        <details>
          <summary>Toutes les séances ({passees.length})</summary>
          <table className="records">
            <tbody>
              {passees.map(({ seance, siennes }) => {
                const point = points.find((p) => p.seanceId === seance.id)
                return (
                  <tr key={seance.id}>
                    <th scope="row">{date(seance.date)}</th>
                    <td>{resumerSeries(exercice, siennes)}</td>
                    <td className="discret">
                      {point && texteValeur(exercice, indicateur, { ...point, lest: undefined })}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </details>
      )}
    </>
  )
}
