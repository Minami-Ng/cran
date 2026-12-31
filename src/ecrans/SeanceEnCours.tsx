import { useRef, useState } from 'react'
import type { SeanceTerminee } from '../App'
import { enregistrerSerie, type BaseCran } from '../base/base'
import { corrigerSerie, terminerSeance, type EtatSeance } from '../base/seances'
import { dateDuJour } from '../calculs/dates'
import { formaterDate, resumerSeries } from '../calculs/format'
import { estNouveauRecord } from '../calculs/records'
import { ChoixExercice } from '../composants/ChoixExercice'
import { Echauffement } from '../composants/Echauffement'
import { ListeExercices } from '../composants/ListeExercices'
import { CorrectionSerie, DELAI_ANTI_REBOND, GrilleSeries, NouvelleSerie } from '../composants/Series'
import type { Exercice, ExerciceDeSeance, Serie } from '../modele/types'
import { chargeObligatoire } from '../modele/validation'
import {
  ajouter,
  apresSerie,
  coteEnAttente,
  deplacer,
  exerciceSuivant,
  indexDeReprise,
  parRang,
  remplacer,
  reperes,
  restantes,
} from '../seance/deroulement'
import { dernierePerformance, preremplir, type Saisie } from '../seance/preremplissage'

interface Info {
  texte: string
  erreur?: boolean
  annuler?: () => Promise<unknown>
}

type Feuille = { type: 'liste' } | { type: 'ajouter' } | { type: 'remplacer'; index: number }

interface Props {
  base: BaseCran
  etat: EtatSeance
  onTerminee: (terminee: SeanceTerminee) => void
}

export function SeanceEnCours({ base, etat, onTerminee }: Props) {
  const { seance, exercices, seances, series } = etat
  const prevus = seance.exercices
  const duJour = series.filter((s) => s.seanceId === seance.id)

  const [courantId, setCourantId] = useState<string | null>(null)
  /** Série en cours de correction, telle qu'elle était avant. */
  const [correction, setCorrection] = useState<Serie | null>(null)
  const [enPlus, setEnPlus] = useState(false)
  const [separes, setSepares] = useState<Record<string, boolean>>({})
  const [feuille, setFeuille] = useState<Feuille | null>(null)
  const [info, setInfo] = useState<Info | null>(null)
  const dernierAppui = useRef(-Infinity)

  const choisi = prevus.findIndex((e) => e.exerciceId === courantId)
  const index = choisi >= 0 ? choisi : indexDeReprise(prevus, duJour)
  const prevu = prevus[index]
  const exercice = prevu && exercices.get(prevu.exerciceId)
  const reste = restantes(prevus, duJour)

  function allerA(nouvelIndex: number) {
    setCourantId(prevus[nouvelIndex]!.exerciceId)
    setCorrection(null)
    setEnPlus(false)
    setFeuille(null)
  }

  /** Exécute une action et affiche clairement un échec d'écriture : une série perdue doit se voir. */
  async function executer(action: () => Promise<void>) {
    try {
      await action()
    } catch (e) {
      console.error(e)
      setInfo({ texte: `Non enregistré. ${e instanceof Error ? e.message : ''}`, erreur: true })
    }
  }

  /** Pour le gros bouton : ignore les rebonds du doigt. */
  function principal(action: () => void | Promise<void>) {
    return () => {
      const maintenant = performance.now()
      if (maintenant - dernierAppui.current < DELAI_ANTI_REBOND) return
      dernierAppui.current = maintenant
      void executer(async () => action())
    }
  }

  async function changerListe(liste: ExerciceDeSeance[], texte: string) {
    await base.seances.update(seance.id, { exercices: liste })
    setInfo({ texte, annuler: () => base.seances.update(seance.id, { exercices: prevus }) })
  }

  async function terminer() {
    onTerminee({ id: seance.id, nombre: await terminerSeance(base, seance.id) })
  }

  async function choisirExercice(nouveau: Exercice) {
    if (prevus.some((e) => e.exerciceId === nouveau.id)) {
      allerA(prevus.findIndex((e) => e.exerciceId === nouveau.id))
      setInfo({ texte: 'Déjà dans la séance.' })
      return
    }
    if (feuille?.type === 'remplacer') {
      const ancien = exercices.get(prevus[feuille.index]!.exerciceId)!
      const commence = duJour.some((s) => s.exerciceId === ancien.id)
      await changerListe(remplacer(prevus, feuille.index, ancien, nouveau, commence), `Remplacé : ${ancien.nom}`)
    } else {
      await changerListe(ajouter(prevus, index, nouveau), `Ajouté : ${nouveau.nom}`)
    }
    setCourantId(nouveau.id)
    setCorrection(null)
    setEnPlus(false)
    setFeuille(null)
  }

  if (seance.rappel?.trim() && !seance.echauffementFait && duJour.length === 0) {
    return (
      <Echauffement
        seance={seance.nom}
        etapes={seance.rappel}
        onFait={principal(async () => void (await base.seances.update(seance.id, { echauffementFait: true })))}
        // Sans aucune série, terminer la séance l'efface : on revient au choix.
        onChanger={() => executer(async () => void (await terminerSeance(base, seance.id)))}
      />
    )
  }

  const enAttente = exercice ? coteEnAttente(duJour.filter((s) => s.exerciceId === exercice.id)) : null
  /** Vrai si l'exercice se note un côté après l'autre : choisi aujourd'hui, sinon comme la dernière fois. */
  const estSepare = (id: string) =>
    exercices.get(id)?.parCote === true &&
    (separes[id] ??
      dernierePerformance(id, seances, series, seance)?.series.some((s) => s.cote) ??
      false)

  if (feuille?.type === 'liste') {
    return (
      <ListeExercices
        seance={seance}
        exercices={exercices}
        reste={reste}
        index={index}
        onAller={allerA}
        onFermer={() => setFeuille(null)}
        onDeplacer={(i, sens) => executer(() => changerListe(deplacer(prevus, i, sens), 'Ordre modifié'))}
        onPasser={(i) =>
          executer(async () => {
            const passe = !prevus[i]!.passe
            await changerListe(prevus.with(i, { ...prevus[i]!, passe }), passe ? 'Exercice passé' : 'Exercice repris')
          })
        }
        onRemplacer={(i) => setFeuille({ type: 'remplacer', index: i })}
        estSepare={estSepare}
        onSeparer={(id) => setSepares({ ...separes, [id]: !estSepare(id) })}
        onAjouter={() => setFeuille({ type: 'ajouter' })}
        onNote={(note) => base.seances.update(seance.id, { note })}
        onTerminer={() => executer(terminer)}
      />
    )
  }
  if (feuille) {
    return (
      <ChoixExercice
        base={base}
        titre={feuille.type === 'ajouter' ? 'Ajouter un exercice' : 'Remplacer par'}
        exercices={[...exercices.values()]}
        onChoix={(e) => executer(() => choisirExercice(e))}
        onFermer={() => setFeuille(prevus.length ? { type: 'liste' } : null)}
      />
    )
  }
  if (!prevu || !exercice) {
    return (
      <main className="ecran">
        <div className="defile pile">
          <h1>{seance.nom}</h1>
          <p className="discret">Aucun exercice pour l'instant.</p>
        </div>
        <div className="bas pile">
          <button onClick={() => executer(terminer)}>Annuler la séance</button>
          <button className="principal" onClick={() => setFeuille({ type: 'ajouter' })}>
            Ajouter un exercice
          </button>
        </div>
      </main>
    )
  }

  const faites = duJour.filter((s) => s.exerciceId === exercice.id).sort((a, b) => a.ordre - b.ordre)
  const derniere = dernierePerformance(exercice.id, seances, series, seance)
  const lettres = reperes(prevus)
  const repere = lettres[index]!

  // Un côté déjà commencé se finit toujours.
  const cote = enAttente ?? (estSepare(exercice.id) ? 'gauche' : null)
  const rang = parRang(faites).length + (enAttente ? 0 : 1)
  const fini = reste[index] === 0 && !enAttente && !enPlus
  const suivant = exerciceSuivant(reste, index)

  async function valider(saisie: Saisie) {
    if (!exercice) return
    if (chargeObligatoire(exercice) && saisie.charge === undefined) {
      setInfo({ texte: "Indique d'abord la charge.", erreur: true })
      return
    }
    const serie = await enregistrerSerie(base, {
      seanceId: seance.id,
      exerciceId: exercice.id,
      ...(saisie.charge !== undefined && { charge: saisie.charge }),
      [exercice.mesure]: saisie.quantite,
      ...(cote && { cote }),
      echauffement: false,
    })
    const apres = [...duJour, serie]
    const resteEnsuite = restantes(prevus, apres)
    const coteRestant = coteEnAttente(apres.filter((s) => s.exerciceId === exercice.id))
    const prochain = coteRestant ? index : apresSerie(prevus, resteEnsuite, index)
    setCourantId(prevus[prochain]!.exerciceId)
    setEnPlus(false)

    const nom = `${repere}, série ${rang} enregistrée`
    const record = estNouveauRecord(exercice, serie, series)
    setInfo({
      texte: record ? `${nom}. Record : ${resumerSeries(exercice, [serie])}` : nom,
      annuler: async () => {
        await base.series.delete(serie.id)
        setCourantId(exercice.id)
      },
    })
  }

  async function corriger(corrigee: Serie) {
    if (!correction) return
    await corrigerSerie(base, corrigee)
    setInfo({ texte: 'Série corrigée', annuler: () => base.series.put(correction) })
  }

  async function supprimer(serie: Serie) {
    await base.series.delete(serie.id)
    setCorrection(null)
    setInfo({ texte: 'Série supprimée', annuler: () => base.series.put(serie) })
  }

  const aCorriger = correction && faites.find((s) => s.id === correction.id)
  let panneau
  if (aCorriger) {
    panneau = (
      <CorrectionSerie
        key={aCorriger.id}
        exercice={exercice}
        serie={aCorriger}
        onModifier={(corrigee) => executer(() => corriger(corrigee))}
        onSupprimer={() => executer(() => supprimer(aCorriger))}
        onFini={principal(() => setCorrection(null))}
      />
    )
  } else if (fini) {
    panneau = (
      <>
        <button
          onClick={() =>
            prevu.passe
              ? executer(() => changerListe(prevus.with(index, { ...prevu, passe: false }), 'Exercice repris'))
              : setEnPlus(true)
          }
        >
          {prevu.passe ? 'Le faire quand même' : 'Faire une série de plus'}
        </button>
        <button
          className="principal"
          onClick={principal(suivant === null ? terminer : () => allerA(suivant))}
        >
          {suivant === null ? 'Terminer la séance' : 'Exercice suivant'}
        </button>
      </>
    )
  } else {
    const initiale = preremplir(prevu, derniere?.series ?? [], faites, cote)
    panneau = (
      <NouvelleSerie
        // Une nouvelle clé remet les compteurs aux valeurs proposées pour la série suivante.
        key={[exercice.id, faites.length, cote, initiale.charge, initiale.quantite].join('|')}
        exercice={exercice}
        initiale={initiale}
        libelle={`Valider la série ${rang}${cote ? `, ${cote}` : ''}`}
        onModifier={() => info?.erreur && setInfo(null)}
        onValider={(saisie) => principal(() => valider(saisie))()}
      />
    )
  }

  return (
    <main className="ecran">
      <header className="rangee navigation">
        <button aria-label="Exercice précédent" disabled={index === 0} onClick={() => allerA(index - 1)}>
          ‹
        </button>
        <button className="etendu" onClick={() => setFeuille({ type: 'liste' })}>
          {repere} · {index + 1} sur {prevus.length} · Liste
        </button>
        <button
          aria-label="Exercice suivant"
          disabled={index === prevus.length - 1}
          onClick={() => allerA(index + 1)}
        >
          ›
        </button>
      </header>

      <div className="defile">
        {seance.date !== dateDuJour() && (
          <div className="carte rangee">
            <span>Séance commencée le {formaterDate(seance.date, dateDuJour())}.</span>
            <button onClick={() => executer(terminer)}>Terminer</button>
          </div>
        )}
        <h1>{exercice.nom}</h1>
        <p className="cible">{texteCible(exercice, prevu)}</p>
        <p className="derniere">
          {derniere
            ? `${formaterDate(derniere.date, dateDuJour())} : ${resumerSeries(exercice, derniere.series)}`
            : 'Première fois avec cet exercice'}
        </p>
        {prevu.enchaineAvecSuivant && prevus[index + 1] && (
          <p className="discret">
            Enchaîne avec {lettres[index + 1]} : {exercices.get(prevus[index + 1]!.exerciceId)?.nom}
          </p>
        )}
        <Consignes key={exercice.id} prevu={prevu} ouvert={!derniere && faites.length === 0} />
        {prevu.passe && <p className="discret">Exercice passé aujourd'hui.</p>}
        <GrilleSeries
          exercice={exercice}
          series={faites}
          selection={aCorriger?.id}
          onChoisir={(serie) => {
            setCorrection(serie.id === correction?.id ? null : serie)
            setInfo(null)
          }}
        />
      </div>

      <div className="bas pile">
        <div className="info">
          <span aria-live="polite" className={info?.erreur ? 'alerte' : 'discret'}>
            {info?.texte}
          </span>
          {info?.annuler && (
            <button
              onClick={() =>
                executer(async () => {
                  await info.annuler!()
                  setCorrection(null)
                  setInfo({ texte: 'Annulé' })
                })
              }
            >
              Annuler
            </button>
          )}
        </div>
        {panneau}
      </div>
    </main>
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

/** Consigne, RIR et tempo. Ouvert tant qu'on découvre l'exercice, à un appui ensuite. */
function Consignes({ prevu: { effort, tempo, consigne }, ouvert }: { prevu: ExerciceDeSeance; ouvert: boolean }) {
  const phases = tempo?.match(/^(\d+)-(\d+)-(\d+)-(\d+)$/)
  const rir = effort?.match(/^RIR (\d)$/)
  if (!consigne && !phases && !rir) return null

  return (
    <details className="discret" open={ouvert}>
      <summary>Consignes</summary>
      <div className="pile serree">
        {consigne && <p>{consigne}</p>}
        {rir && <p>RIR {rir[1]} : arrête-toi quand tu pourrais encore faire {rir[1]} reps, pas plus.</p>}
        {phases && (
          <p>
            Tempo : {phases[1]} s de descente, {phases[2]} s de pause en bas, {phases[3]} s de montée, {phases[4]} s de
            pause en haut.
          </p>
        )}
      </div>
    </details>
  )
}
