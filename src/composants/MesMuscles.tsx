import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { formaterDate, formaterDelai, formaterNombre } from '../calculs/format'
import { OBJECTIF_SERIES, REPERE_SERIES, prevuPour, type BilanMuscles, type EtatMuscle } from '../calculs/muscles'
import { avecMajuscule } from '../modele/groupes'
import type { Muscle } from '../modele/muscles'
import type { DateJour, Exercice, ModeleSeance } from '../modele/types'
import { jourDe } from '../seance/duJour'
import { FormulaireExercice } from './FormulaireExercice'
import { Icone } from './Icone'

const compterSeries = (nombre: number) => `${formaterNombre(nombre)} série${nombre >= 2 ? 's' : ''}`

/** « Abdos, épaules », « Abdos, épaules et 3 autres ». */
export function nommerMuscles(etats: EtatMuscle[]): string {
  const noms = etats.map((e) => e.muscle)
  return avecMajuscule(noms.length > 3 ? `${noms.slice(0, 2).join(', ')} et ${noms.length - 2} autres` : noms.join(', '))
}

interface PropsListe {
  bilan: BilanMuscles
  aujourdhui: DateJour
  onMuscle: (muscle: Muscle) => void
  onPreciser: (exercice: Exercice) => void
}

/** Chaque muscle sur 7 jours : ceux à compléter, le moins travaillé d'abord, puis ceux qui ont leurs séries. */
export function ListeMuscles({ bilan, aujourdhui, onMuscle, onPreciser }: PropsListe) {
  const tries = bilan.muscles.toSorted((a, b) => a.series - b.series)
  const aCompleter = tries.filter((m) => m.series < OBJECTIF_SERIES)
  const atteints = tries.filter((m) => m.series >= OBJECTIF_SERIES).reverse()
  const quand = ({ dernier, series }: EtatMuscle) =>
    dernier ? formaterDelai(dernier.date, aujourdhui) : series > 0 ? 'indirectement' : 'jamais'
  const ligne = (etat: EtatMuscle, detail?: string) => (
    <button
      key={etat.muscle}
      className="muscle"
      aria-label={[avecMajuscule(etat.muscle), compterSeries(etat.series), detail].filter(Boolean).join(', ')}
      onClick={() => onMuscle(etat.muscle)}
    >
      <span>
        {avecMajuscule(etat.muscle)}
        {detail && <small>{detail}</small>}
      </span>
      <span className="jauge-muscle">
        <b style={{ width: `${Math.min(1, etat.series / REPERE_SERIES) * 100}%` }} />
        <i style={{ left: `${(OBJECTIF_SERIES / REPERE_SERIES) * 100}%` }} />
      </span>
      <strong>
        {!detail && <Icone nom="fait" taille={18} />}
        {formaterNombre(etat.series)}
      </strong>
    </button>
  )
  return (
    <>
      <p className="discret">
        Séries des 7 derniers jours. Objectif : {OBJECTIF_SERIES} par muscle. {REPERE_SERIES} est un repère pour prendre du
        muscle.
      </p>
      {aCompleter.length > 0 && (
        <section className="carte" aria-label="À compléter">
          <h2>À compléter</h2>
          <div className="muscle echelle" aria-hidden="true">
            <span />
            <span>
              <i style={{ left: `${(OBJECTIF_SERIES / REPERE_SERIES) * 100}%` }}>{OBJECTIF_SERIES}</i>
              <i style={{ left: '100%' }}>{REPERE_SERIES}</i>
            </span>
          </div>
          {aCompleter.map((m) => ligne(m, quand(m)))}
        </section>
      )}
      {atteints.length > 0 && (
        <section className="carte" aria-label="Objectif atteint">
          <h2>Objectif atteint</h2>
          {atteints.map((m) => ligne(m))}
        </section>
      )}
      {bilan.aPreciser.length > 0 && (
        <section className="pile serree">
          <h2 className="rubrique">Pas comptés : quel muscle ?</h2>
          {bilan.aPreciser.map((e) => (
            <button key={e.id} className="ligne" onClick={() => onPreciser(e)}>
              <span>{e.nom}</span>
              <Icone nom="suivant" taille={20} />
            </button>
          ))}
        </section>
      )}
      <details className="discret">
        <summary>Comment c'est compté</summary>
        <div className="pile serree">
          <p>
            Une série compte 1 pour le muscle principal de l'exercice, et une demie pour les autres. Les sauts ne comptent
            pas : ces repères viennent d'études sur la musculation.
          </p>
          <p>
            Ce sont des moyennes, pas des règles. Un muscle est signalé sur l'accueil après plus de 7 jours sans exercice
            dédié, s'il n'a pas ses {OBJECTIF_SERIES} séries.
          </p>
        </div>
      </details>
    </>
  )
}

interface Props {
  base: BaseCran
  bilan: BilanMuscles
  modeles: ModeleSeance[]
  exercices: Exercice[]
  aujourdhui: DateJour
  /** Ouvrir directement ce muscle, ou l'exercice à préciser. « Retour » ferme alors la feuille. */
  depart?: Muscle | Exercice
  onFermer: () => void
}

/** La liste des muscles, puis le détail de celui qu'on touche. Elle informe : rien ne s'ajoute à la séance. */
export function MesMuscles({ base, bilan, modeles, exercices, aujourdhui, depart, onFermer }: Props) {
  const [ouvert, setOuvert] = useState<Muscle | Exercice | null>(depart ?? null)
  const revenir = () => (depart ? onFermer() : setOuvert(null))

  if (ouvert && typeof ouvert === 'object') {
    return <FormulaireExercice base={base} exercice={ouvert} onEnregistre={revenir} onFermer={revenir} />
  }
  const etat = bilan.muscles.find((m) => m.muscle === ouvert)
  if (etat) {
    return <DetailMuscle etat={etat} modeles={modeles} exercices={exercices} aujourdhui={aujourdhui} onFermer={revenir} />
  }
  return (
    <section className="feuille" role="dialog" aria-label="Mes muscles">
      <header>
        <h2>Mes muscles</h2>
        <button onClick={onFermer}>Fermer</button>
      </header>
      <div className="defile pile">
        <ListeMuscles bilan={bilan} aujourdhui={aujourdhui} onMuscle={setOuvert} onPreciser={setOuvert} />
      </div>
    </section>
  )
}

function DetailMuscle(props: {
  etat: EtatMuscle
  modeles: ModeleSeance[]
  exercices: Exercice[]
  aujourdhui: DateJour
  onFermer: () => void
}) {
  const { etat, modeles, exercices, aujourdhui } = props
  const { muscle, series, travail, dernier } = etat
  const nom = avecMajuscule(muscle)
  const prevus = prevuPour(muscle, modeles, exercices)
  return (
    <section className="feuille" role="dialog" aria-label={nom}>
      <header>
        <h2>{nom}</h2>
        <button onClick={props.onFermer}>Retour</button>
      </header>
      <div className="defile pile">
        <section className="carte">
          <p className="chiffre">{compterSeries(series)}</p>
          <p className="discret">ces 7 derniers jours, pour un objectif de {OBJECTIF_SERIES}</p>
          {travail.length > 0 && (
            <dl className="programme">
              {travail.map(({ exercice, series: faites, compte }) => (
                <div key={exercice.id}>
                  <dt>
                    {exercice.nom}
                    {compte < faites && (
                      <span className="discret petit ligne-seule">
                        {compterSeries(faites)}, comptée{faites >= 2 ? 's' : ''} pour moitié
                      </span>
                    )}
                  </dt>
                  <dd>{formaterNombre(compte)}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
        <section className="carte pile serree">
          <h2>Dernier exercice dédié</h2>
          {dernier ? (
            <div>
              <p>{dernier.exercice.nom}</p>
              <p className="discret">
                Le {formaterDate(dernier.date, aujourdhui)}, {formaterDelai(dernier.date, aujourdhui)}
              </p>
            </div>
          ) : (
            <p className="discret">Aucun pour l'instant.</p>
          )}
        </section>
        <section className="carte">
          <h2>Dans tes séances</h2>
          {prevus.length > 0 ? (
            <dl className="programme">
              {prevus.map(({ modele, exercice, series: prevues }) => (
                <div key={`${modele.id} ${exercice.id}`}>
                  <dt>
                    {exercice.nom}
                    <span className="discret petit ligne-seule">
                      {[modele.nom, jourDe(modele)].filter(Boolean).join(' · ')}
                    </span>
                  </dt>
                  <dd className="discret">{compterSeries(prevues)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="discret">Aucun exercice dédié dans ton programme.</p>
          )}
        </section>
      </div>
    </section>
  )
}
