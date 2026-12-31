import { useEffect, useRef, useState } from 'react'
import { enregistrerSerie, type BaseCran } from '../base/base'
import { corrigerSerie, modifierSeance, supprimerSeance } from '../base/seances'
import { avecMajuscule } from '../modele/groupes'
import { formaterDateLongue } from '../calculs/format'
import { dureeEnMinutes, formaterDuree } from '../calculs/heures'
import { parExercice } from '../calculs/historique'
import { ChampDate } from '../composants/ChampDate'
import { ChampHeure } from '../composants/ChampHeure'
import { ChoixExercice } from '../composants/ChoixExercice'
import { CorrectionSerie, DELAI_ANTI_REBOND, GrilleSeries, NouvelleSerie } from '../composants/Series'
import { Suppression } from '../composants/Suppression'
import type { Exercice, Seance, Serie } from '../modele/types'
import { chargeObligatoire } from '../modele/validation'
import { ajouter, coteEnAttente } from '../seance/deroulement'
import { dernierePerformance, preremplir, type Saisie } from '../seance/preremplissage'

interface Props {
  base: BaseCran
  seance: Seance
  exercices: Exercice[]
  seances: Seance[]
  series: Serie[]
  onFermer: () => void
}

interface Info {
  texte: string
  erreur?: boolean
  annuler?: () => Promise<unknown>
}

/** Ce qui est ouvert en bas de l'écran. Pour une correction, `avant` est la série telle qu'elle était. */
type Action = { type: 'corriger'; exerciceId: string; avant: Serie } | { type: 'ajouter'; exerciceId: string }

/** Une séance passée : la relire, corriger une série, en ajouter une oubliée, ou tout supprimer. */
export function FicheSeance({ base, seance, exercices, seances, series, onFermer }: Props) {
  const [action, setAction] = useState<Action | null>(null)
  const [choix, setChoix] = useState(false)
  const [info, setInfo] = useState<Info | null>(null)
  const [nom, setNom] = useState(seance.nom)
  const [note, setNote] = useState(seance.note ?? '')
  const actif = useRef<HTMLElement>(null)
  const dernierAjout = useRef(-Infinity)
  // Le panneau du bas prend de la place : l'exercice touché doit rester visible.
  useEffect(() => {
    void actif.current?.scrollIntoView?.({ block: 'nearest' })
  }, [action])

  const parId = new Map(exercices.map((e) => [e.id, e]))
  const siennes = series.filter((s) => s.seanceId === seance.id)
  const groupes = parExercice(siennes)
  const duree = dureeEnMinutes(seance)
  const texteSeries = siennes.length > 1 ? ` et ses ${siennes.length} séries` : siennes.length ? ' et sa série' : ''
  // Un exercice qu'on vient de choisir n'a pas encore de série, mais il doit déjà apparaître.
  if (action && !groupes.some((g) => g.exerciceId === action.exerciceId)) {
    groupes.push({ exerciceId: action.exerciceId, series: [] })
  }

  async function executer(faire: () => Promise<void>) {
    try {
      await faire()
    } catch (e) {
      console.error(e)
      setInfo({ texte: `Non enregistré. ${e instanceof Error ? e.message : ''}`, erreur: true })
    }
  }

  function ouvrir(nouvelle: Action | null) {
    setAction(nouvelle)
    setInfo(null)
  }

  const modifier = (modif: Parameters<typeof modifierSeance>[2]) =>
    executer(async () => {
      await modifierSeance(base, seance.id, modif)
      setInfo(null)
    })

  async function valider(exercice: Exercice, cote: Serie['cote'] | null, saisie: Saisie) {
    if (chargeObligatoire(exercice) && saisie.charge === undefined) {
      setInfo({ texte: "Indique d'abord la charge.", erreur: true })
      return
    }
    if (performance.now() - dernierAjout.current < DELAI_ANTI_REBOND) return
    dernierAjout.current = performance.now()
    const serie = await base.transaction('rw', base.exercices, base.seances, base.series, async () => {
      if (!seance.exercices.some((e) => e.exerciceId === exercice.id)) {
        const liste = ajouter(seance.exercices, Math.max(0, seance.exercices.length - 1), exercice)
        await base.seances.update(seance.id, { exercices: liste })
      }
      return enregistrerSerie(base, {
        seanceId: seance.id,
        exerciceId: exercice.id,
        ...(saisie.charge !== undefined && { charge: saisie.charge }),
        [exercice.mesure]: saisie.quantite,
        ...(cote && { cote }),
        echauffement: false,
      })
    })
    // Après la gauche, on reste ouvert pour noter la droite.
    if (cote !== 'gauche') setAction(null)
    setInfo({ texte: `${exercice.nom} : série ajoutée`, annuler: () => base.series.delete(serie.id) })
  }

  if (choix) {
    return (
      <ChoixExercice
        base={base}
        titre="Ajouter un exercice"
        exercices={exercices}
        onChoix={(e) => {
          setChoix(false)
          ouvrir({ type: 'ajouter', exerciceId: e.id })
        }}
        onFermer={() => setChoix(false)}
      />
    )
  }

  let panneau
  const exercice = action && parId.get(action.exerciceId)
  if (action?.type === 'corriger' && exercice) {
    const serie = siennes.find((s) => s.id === action.avant.id)
    panneau = serie && (
      <CorrectionSerie
        key={serie.id}
        exercice={exercice}
        serie={serie}
        confirmer
        onModifier={(corrigee) =>
          executer(async () => {
            await corrigerSerie(base, corrigee)
            setInfo({ texte: 'Série corrigée', annuler: () => corrigerSerie(base, action.avant) })
          })
        }
        onSupprimer={() =>
          executer(async () => {
            await base.series.delete(serie.id)
            ouvrir(null)
            setInfo({ texte: 'Série supprimée' })
          })
        }
        onFini={() => ouvrir(null)}
      />
    )
  } else if (action && exercice) {
    const faites = groupes.find((g) => g.exerciceId === exercice.id)!.series
    const prevu =
      seance.exercices.find((e) => e.exerciceId === exercice.id) ?? ajouter([], 0, exercice)[0]!
    const cote = coteEnAttente(faites) ?? (faites.at(-1)?.cote ? 'gauche' : null)
    const avant = dernierePerformance(exercice.id, seances, series, seance)?.series ?? []
    panneau = (
      <>
        <NouvelleSerie
          key={`${exercice.id}|${cote}|${faites.length}`}
          exercice={exercice}
          initiale={preremplir(prevu, avant, faites, cote)}
          libelle={`Valider la série${cote ? `, ${cote}` : ''}`}
          onModifier={() => info?.erreur && setInfo(null)}
          onValider={(saisie) => executer(() => valider(exercice, cote, saisie))}
        />
        <button className="lien" onClick={() => ouvrir(null)}>
          Ne rien ajouter
        </button>
      </>
    )
  }

  return (
    <section className="feuille" role="dialog" aria-label={`Séance du ${formaterDateLongue(seance.date)}`}>
      <header>
        <h2>{seance.nom}</h2>
        <button onClick={onFermer}>Fermer</button>
      </header>
      <div className="defile pile">
        <p className="discret">
          {avecMajuscule(formaterDateLongue(seance.date))}
          {duree !== null && ` · ${formaterDuree(duree)}`}
          {groupes.length > 0 && '. Touche une série pour la corriger.'}
        </p>
        {seance.note && <p className="carte note">{seance.note}</p>}
        {groupes.map(({ exerciceId, series: faites }) => {
          const e = parId.get(exerciceId)
          if (!e) return null
          const ouvert = action?.exerciceId === exerciceId
          return (
            <section key={exerciceId} ref={ouvert ? actif : undefined}>
              <h3>{e.nom}</h3>
              <GrilleSeries
                exercice={e}
                series={faites}
                selection={action?.type === 'corriger' ? action.avant.id : undefined}
                onChoisir={(serie) =>
                  ouvrir(
                    action?.type === 'corriger' && action.avant.id === serie.id
                      ? null
                      : { type: 'corriger', exerciceId, avant: serie },
                  )
                }
                onAjouter={() => ouvrir({ type: 'ajouter', exerciceId })}
              />
              {faites
                .filter((s) => s.note)
                .map((s) => (
                  <p key={s.id} className="discret petit">
                    {s.note}
                  </p>
                ))}
            </section>
          )
        })}
        <button onClick={() => setChoix(true)}>Ajouter un exercice oublié</button>

        <label className="pile serree">
          <span>Note</span>
          <textarea
            className="champ"
            rows={3}
            value={note}
            onChange={(e) => {
              setNote(e.target.value)
              void modifier({ note: e.target.value || undefined })
            }}
          />
        </label>
        <label className="pile serree">
          <span>Nom</span>
          <input
            className="champ"
            value={nom}
            onChange={(e) => {
              setNom(e.target.value)
              if (e.target.value.trim()) void modifier({ nom: e.target.value })
            }}
            onBlur={() => setNom(seance.nom)}
          />
        </label>
        <ChampDate valeur={seance.date} onChange={(date) => modifier({ date })} />
        <div className="paire">
          <ChampHeure nom="Arrivée" valeur={seance.heureDebut} onChange={(heureDebut) => modifier({ heureDebut })} />
          <ChampHeure nom="Fin" valeur={seance.heureFin} onChange={(heureFin) => modifier({ heureFin })} />
        </div>

        <Suppression
          libelle="Supprimer cette séance"
          question={`Supprimer cette séance${texteSeries} ? C'est définitif.`}
          confirmation="Oui, supprimer la séance"
          // Rien à refermer : la fiche disparaît d'elle-même quand la liste sait que la séance n'existe plus.
          onSupprimer={() => executer(() => supprimerSeance(base, seance.id))}
        />
      </div>
      {(info || panneau) && (
        <div className="bas pile">
          {info && (
            <div className="info">
              <span aria-live="polite" className={info.erreur ? 'alerte' : 'discret'}>
                {info.texte}
              </span>
              {info.annuler && (
                <button
                  onClick={() =>
                    executer(async () => {
                      await info.annuler!()
                      setAction(null)
                      setInfo({ texte: 'Annulé' })
                    })
                  }
                >
                  Annuler
                </button>
              )}
            </div>
          )}
          {panneau}
        </div>
      )}
    </section>
  )
}
