import { useEffect, useRef, useState } from 'react'
import type { BaseCran } from '../base/base'
import {
  ajouterSerieOubliee,
  corrigerSerie,
  modifierSeance,
  remplacerExercice,
  retablirSeance,
  retirerExercice,
  supprimerSeance,
  type CopieSeance,
} from '../base/seances'
import { dateDuJour } from '../calculs/dates'
import { formaterDateCourante, formaterDateLongue } from '../calculs/format'
import { dureeEnMinutes, formaterDuree } from '../calculs/heures'
import { parExercice } from '../calculs/historique'
import { ChampDate } from '../composants/ChampDate'
import { ChampHeure } from '../composants/ChampHeure'
import { ChoixExercice } from '../composants/ChoixExercice'
import { CorrectionSerie, DELAI_ANTI_REBOND, GrilleSeries, NouvelleSerie } from '../composants/Series'
import { SaisieSerie } from '../composants/SaisieSerie'
import { Suppression } from '../composants/Suppression'
import type { DateJour, Exercice, Seance, Serie } from '../modele/types'
import { chargeObligatoire } from '../modele/validation'
import { ajouter, coteEnAttente, exerciceSuivant, parRang, restantes } from '../seance/deroulement'
import { aDemander } from '../seance/passee'
import { avecChargeParDefaut, dernierePerformance, preremplir, type Saisie } from '../seance/preremplissage'

interface Props {
  base: BaseCran
  seance: Seance
  exercices: Exercice[]
  seances: Seance[]
  series: Serie[]
  /** Séance oubliée, qu'on vient de créer : tous ses exercices s'affichent, et on les note l'un après l'autre. */
  aRemplir?: boolean
  /** Avec une copie si la séance, restée vide, a été retirée. */
  onFermer: (retiree?: CopieSeance) => void
}

interface Info {
  texte: string
  erreur?: boolean
  annuler?: () => Promise<unknown>
  /** Où revenir après « Annuler », si l'on était en train de noter des séries. */
  retour?: Action
}

/** Ce qui est ouvert en bas de l'écran. */
type Action =
  /** `avant` est la série telle qu'elle était. */
  | { type: 'corriger'; exerciceId: string; avant: Serie }
  | { type: 'ajouter'; exerciceId: string }
  /** La charge ne se compte pas pareil : il faut la demander avant de remplacer. */
  | { type: 'remplacer'; exerciceId: string; nouveau: Exercice; saisie: Saisie }

/** Une séance passée : la relire, corriger une série, changer les exercices ou la date, ou tout supprimer. */
export function FicheSeance({ base, seance, exercices, seances, series, aRemplir = false, onFermer }: Props) {
  const parId = new Map(exercices.map((e) => [e.id, e]))
  const siennes = series.filter((s) => s.seanceId === seance.id)
  const premier = aRemplir && siennes.length === 0 ? seance.exercices[0] : undefined
  const [action, setAction] = useState<Action | null>(
    premier && parId.has(premier.exerciceId) ? { type: 'ajouter', exerciceId: premier.exerciceId } : null,
  )
  /** Choix d'un exercice à ajouter, ou à mettre à la place d'un autre. */
  const [choix, setChoix] = useState<{ ancien?: Exercice } | null>(null)
  const [info, setInfo] = useState<Info | null>(null)
  const [nom, setNom] = useState(seance.nom)
  const [note, setNote] = useState(seance.note ?? '')
  const actif = useRef<HTMLElement>(null)
  const dernierAjout = useRef(-Infinity)
  // Le panneau du bas prend de la place : l'exercice touché, et la série qu'on vient d'y noter, doivent rester visibles.
  useEffect(() => {
    void actif.current?.scrollIntoView?.({ block: 'nearest' })
  }, [action, info, siennes.length])

  const copie: CopieSeance = { seance, series: siennes }
  const duree = dureeEnMinutes(seance)
  const texteSeries = siennes.length > 1 ? ` et ses ${siennes.length} séries` : siennes.length ? ' et sa série' : ''
  const groupes = parExercice(siennes)
  const montrer = (exerciceId: string) => {
    if (!groupes.some((g) => g.exerciceId === exerciceId)) groupes.push({ exerciceId, series: [] })
  }
  if (aRemplir) {
    // Dans l'ordre prévu, sans attendre la première série.
    for (const e of seance.exercices) montrer(e.exerciceId)
    const rang = (id: string) => seance.exercices.findIndex((e) => e.exerciceId === id)
    groupes.sort((a, b) => rang(a.exerciceId) - rang(b.exerciceId))
  }
  // Un exercice qu'on vient de choisir n'a pas encore de série, mais il doit déjà apparaître.
  if (action) montrer(action.exerciceId)
  const seriesDe = (id: string) => groupes.find((g) => g.exerciceId === id)?.series ?? []
  const prevuPour = (e: Exercice) =>
    seance.exercices.find((p) => p.exerciceId === e.id) ?? ajouter([], 0, e)[0]!

  async function executer(faire: () => Promise<void>) {
    try {
      await faire()
    } catch (e) {
      console.error(e)
      setInfo({ texte: `Non enregistré. ${e instanceof Error ? e.message : ''}`, erreur: true })
    }
  }

  /** Fait un changement, et propose de remettre la séance exactement comme elle était. */
  const changer = (texte: string, faire: () => Promise<unknown>, retour?: Action) =>
    executer(async () => {
      await faire()
      setInfo({ texte, annuler: () => retablirSeance(base, copie), retour })
    })

  function ouvrir(nouvelle: Action | null) {
    setAction(nouvelle)
    setInfo(null)
  }

  const modifier = (modif: Parameters<typeof modifierSeance>[2]) =>
    executer(async () => {
      await modifierSeance(base, seance.id, modif)
      setInfo(null)
    })

  function changerDate(date: DateJour, avant: DateJour) {
    const autre = seances.find((s) => s.id !== seance.id && s.date === date)
    void executer(async () => {
      await modifierSeance(base, seance.id, { date })
      setInfo({
        texte: `Date changée : ${formaterDateCourante(date, dateDuJour())}.${autre ? ` Ce jour-là, il y a aussi « ${autre.nom} ».` : ''}`,
        annuler: () => modifierSeance(base, seance.id, { date: avant }),
      })
    })
  }

  async function valider(exercice: Exercice, cote: Serie['cote'] | null, saisie: Saisie) {
    if (chargeObligatoire(exercice) && saisie.charge === undefined) {
      setInfo({ texte: "Indique d'abord la charge.", erreur: true })
      return
    }
    if (performance.now() - dernierAjout.current < DELAI_ANTI_REBOND) return
    dernierAjout.current = performance.now()
    const nouvelle = {
      seanceId: seance.id,
      exerciceId: exercice.id,
      ...(saisie.charge !== undefined && { charge: saisie.charge }),
      [exercice.mesure]: saisie.quantite,
      ...(cote && { cote }),
      echauffement: false,
    }
    const faites = [...siennes, { ...nouvelle, id: '', ordre: Infinity }]
    const rang = parRang(faites.filter((s) => s.exerciceId === exercice.id)).length
    await changer(
      `${exercice.nom} : série ${rang} ajoutée`,
      () => ajouterSerieOubliee(base, exercice, nouvelle),
      { type: 'ajouter', exerciceId: exercice.id },
    )
    // On enchaîne jusqu'au nombre de séries prévu. Après la gauche, il reste toujours la droite à noter.
    if (cote === 'gauche' || rang < prevuPour(exercice).series) return
    const reste = restantes(seance.exercices, faites)
    const suivant = aRemplir
      ? exerciceSuivant(reste, seance.exercices.findIndex((e) => e.exerciceId === exercice.id))
      : null
    setAction(suivant === null ? null : { type: 'ajouter', exerciceId: seance.exercices[suivant]!.exerciceId })
  }

  const retirer = (exercice: Exercice) =>
    changer(`Retiré : ${exercice.nom}`, () => retirerExercice(base, seance.id, exercice.id))

  const remplacer = (ancien: Exercice, nouveau: Exercice, saisie?: Partial<Saisie>) =>
    changer(`${ancien.nom} remplacé par ${nouveau.nom}`, () =>
      remplacerExercice(base, seance.id, ancien, nouveau, saisie),
    )

  function choisir(nouveau: Exercice, ancien: Exercice | undefined) {
    setChoix(null)
    if (!ancien) return ouvrir({ type: 'ajouter', exerciceId: nouveau.id })
    ouvrir(null)
    if (groupes.some((g) => g.exerciceId === nouveau.id)) {
      setInfo({ texte: `${nouveau.nom} est déjà dans la séance.`, erreur: true })
    } else if (seriesDe(ancien.id).length > 0 && aDemander(ancien, nouveau) !== 'rien') {
      const avant = dernierePerformance(nouveau.id, seances, series, seance)?.series ?? []
      const saisie = avecChargeParDefaut(nouveau, preremplir(prevuPour(nouveau), avant, [], null))
      setAction({ type: 'remplacer', exerciceId: ancien.id, nouveau, saisie })
    } else {
      void remplacer(ancien, nouveau)
      if (seriesDe(ancien.id).length === 0) setAction({ type: 'ajouter', exerciceId: nouveau.id })
    }
  }

  /** Une séance sans aucune série ne se garde pas, comme à la fin d'une séance normale. */
  function fermer() {
    if (siennes.length > 0) return onFermer()
    onFermer(copie)
    void supprimerSeance(base, seance.id)
  }

  if (choix) {
    const { ancien } = choix
    return (
      <ChoixExercice
        base={base}
        titre={ancien ? `Changer ${ancien.nom}` : 'Ajouter un exercice'}
        exercices={exercices}
        aRemplacer={ancien}
        dansLaSeance={groupes.map((g) => g.exerciceId)}
        prevus={seance.exercices.flatMap((p) => {
          const e = parId.get(p.exerciceId)
          return e && !groupes.some((g) => g.exerciceId === e.id) ? [e] : []
        })}
        autre={
          ancien && {
            libelle: 'Retirer de la séance',
            faire: () => {
              setChoix(null)
              setAction(null)
              void retirer(ancien)
            },
          }
        }
        onChoix={(e) => choisir(e, ancien)}
        onFermer={() => setChoix(null)}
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
        onSupprimer={() => {
          setAction(null)
          // Sans série, l'exercice disparaît de l'écran : il doit aussi quitter la liste de la séance.
          const derniere = seriesDe(exercice.id).length === 1
          void changer('Série supprimée', () =>
            derniere ? retirerExercice(base, seance.id, exercice.id) : base.series.delete(serie.id),
          )
        }}
        onFini={() => ouvrir(null)}
      />
    )
  } else if (action?.type === 'remplacer' && exercice) {
    const { nouveau, saisie } = action
    const nombre = parRang(seriesDe(exercice.id)).length
    panneau = (
      <>
        <div className="rangee">
          <h3>
            {nouveau.nom}, {nombre > 1 ? `pour les ${nombre} séries` : 'pour la série'}
          </h3>
          <button className="lien" onClick={() => ouvrir(null)}>
            Annuler
          </button>
        </div>
        <SaisieSerie
          exercice={nouveau}
          saisie={saisie}
          seulementCharge={aDemander(exercice, nouveau) === 'charge'}
          onChange={(nouvelle) => {
            setAction({ ...action, saisie: nouvelle })
            setInfo(null)
          }}
        />
        <button
          className="principal"
          onClick={() => {
            if (chargeObligatoire(nouveau) && saisie.charge === undefined) {
              return setInfo({ texte: "Indique d'abord la charge.", erreur: true })
            }
            setAction(null)
            void remplacer(exercice, nouveau, saisie)
          }}
        >
          Remplacer l'exercice
        </button>
      </>
    )
  } else if (action && exercice) {
    const faites = seriesDe(exercice.id)
    const enAttente = coteEnAttente(faites)
    const cote = enAttente ?? (faites.at(-1)?.cote ? 'gauche' : null)
    const avant = dernierePerformance(exercice.id, seances, series, seance)?.series ?? []
    panneau = (
      <>
        <div className="rangee">
          <h3>{exercice.nom}</h3>
          <button className="lien" onClick={() => ouvrir(null)}>
            Terminé
          </button>
        </div>
        <NouvelleSerie
          key={`${exercice.id}|${cote}|${faites.length}`}
          exercice={exercice}
          initiale={preremplir(prevuPour(exercice), avant, faites, cote)}
          libelle={`Valider la série ${parRang(faites).length + (enAttente ? 0 : 1)}${cote ? `, ${cote}` : ''}`}
          onModifier={() => info?.erreur && setInfo(null)}
          onValider={(saisie) => executer(() => valider(exercice, cote, saisie))}
        />
      </>
    )
  }

  return (
    <section className="feuille" role="dialog" aria-label={`Séance du ${formaterDateLongue(seance.date)}`}>
      <header>
        <h2>{seance.nom}</h2>
        <button onClick={fermer}>Fermer</button>
      </header>
      <div className="defile pile">
        <ChampDate
          enLettres
          valeur={seance.date}
          suite={duree === null ? undefined : formaterDuree(duree)}
          onChange={changerDate}
        />
        {seance.note && <p className="carte note">{seance.note}</p>}
        {groupes.map(({ exerciceId, series: faites }) => {
          const e = parId.get(exerciceId)
          if (!e) return null
          const ouvert = action?.exerciceId === exerciceId
          return (
            <section key={exerciceId} ref={ouvert ? actif : undefined}>
              <div className="rangee">
                <h3>{e.nom}</h3>
                <button aria-label={`Changer ${e.nom}`} onClick={() => setChoix({ ancien: e })}>
                  Changer
                </button>
              </div>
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
        <button onClick={() => setChoix({})}>Ajouter un exercice</button>
        {siennes.length === 0 && !action && (
          <p className="discret">Sans aucune série, cette séance ne sera pas gardée.</p>
        )}

        <details>
          <summary>Nom, note et heures</summary>
          <div className="pile">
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
            <div className="paire">
              <ChampHeure nom="Arrivée" valeur={seance.heureDebut} onChange={(heureDebut) => modifier({ heureDebut })} />
              <ChampHeure nom="Fin" valeur={seance.heureFin} onChange={(heureFin) => modifier({ heureFin })} />
            </div>
          </div>
        </details>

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
                      setAction(action?.type === 'ajouter' && info.retour ? info.retour : null)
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
