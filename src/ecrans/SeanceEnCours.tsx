import { useRef, useState } from 'react'
import type { SeanceTerminee } from '../App'
import { enregistrerSeries, type BaseCran } from '../base/base'
import { abandonnerSeance, corrigerSerie, terminerSeance, type EtatSeance } from '../base/seances'
import { dateDuJour } from '../calculs/dates'
import { formaterDate, resumerSeries } from '../calculs/format'
import { estNouveauRecord } from '../calculs/records'
import { ChoixExercice } from '../composants/ChoixExercice'
import { Echauffement } from '../composants/Echauffement'
import { ExerciceDuJour } from '../composants/ExerciceDuJour'
import { ListeExercices } from '../composants/ListeExercices'
import { Quitter } from '../composants/Quitter'
import { SaisieSerie } from '../composants/SaisieSerie'
import { CorrectionSerie, DELAI_ANTI_REBOND } from '../composants/Series'
import type { Exercice, ExerciceDeSeance, Serie } from '../modele/types'
import { chargeObligatoire } from '../modele/validation'
import {
  ajouter,
  deplacer,
  exerciceSuivant,
  indexDeReprise,
  pageDe,
  prochainTour,
  remplacer,
  reperes,
  restantes,
} from '../seance/deroulement'
import { avecChargeParDefaut, dernierePerformance, preremplir, type Saisie } from '../seance/preremplissage'

interface Info {
  texte: string
  erreur?: boolean
  annuler?: () => Promise<unknown>
}

type Feuille = { type: 'liste' } | { type: 'quitter' } | { type: 'ajouter' } | { type: 'remplacer'; index: number }

interface Props {
  base: BaseCran
  etat: EtatSeance
  onTerminee: (terminee: SeanceTerminee) => void
  /** Revenir à l'accueil sans terminer. */
  onPause: () => void
}

export function SeanceEnCours({ base, etat, onTerminee, onPause }: Props) {
  const { seance, exercices, seances, series } = etat
  const prevus = seance.exercices
  const duJour = series.filter((s) => s.seanceId === seance.id)

  const [courantId, setCourantId] = useState<string | null>(null)
  /** Série en cours de correction, telle qu'elle était avant. */
  const [correction, setCorrection] = useState<Serie | null>(null)
  const [enPlus, setEnPlus] = useState(false)
  /** Valeurs changées avec les compteurs, par série à noter. Sans changement, on garde les valeurs proposées. */
  const [saisies, setSaisies] = useState<Record<string, Saisie>>({})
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

  /** Rien de noté : rien à garder, on revient directement au choix de la séance. */
  function quitter() {
    if (duJour.length > 0) setFeuille({ type: 'quitter' })
    else void executer(async () => void (await terminerSeance(base, seance.id)))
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
        onChanger={quitter}
      />
    )
  }

  /** Vrai si l'exercice se note un côté après l'autre : choisi aujourd'hui, sinon comme la dernière fois. */
  const estSepare = (id: string) =>
    exercices.get(id)?.parCote === true &&
    (separes[id] ??
      dernierePerformance(id, seances, series, seance)?.series.some((s) => s.cote) ??
      false)

  if (feuille?.type === 'quitter') {
    return (
      <Quitter
        seance={seance.nom}
        nombre={duJour.length}
        onContinuer={() => setFeuille(null)}
        onPause={onPause}
        onTerminer={() => executer(terminer)}
        onAbandonner={() =>
          executer(async () => {
            const abandon = await abandonnerSeance(base, seance)
            onTerminee({ id: seance.id, nombre: duJour.length, abandon })
          })
        }
      />
    )
  }
  if (feuille?.type === 'liste') {
    return (
      <ListeExercices
        seance={seance}
        exercices={exercices}
        reste={reste}
        page={pageDe(prevus, index)}
        onAller={allerA}
        onFermer={() => setFeuille(null)}
        onDeplacer={(i, sens) => executer(() => changerListe(deplacer(prevus, i, sens), 'Ordre modifié'))}
        onPasser={(i) =>
          executer(async () => {
            const passe = !prevus[i]!.passe
            await changerListe(prevus.with(i, { ...prevus[i]!, passe }), passe ? 'Exercice passé' : 'Exercice repris')
          })
        }
        onEnchainer={(i) =>
          executer(() => {
            const enchaineAvecSuivant = !prevus[i]!.enchaineAvecSuivant
            const liste = prevus.with(i, { ...prevus[i]!, enchaineAvecSuivant })
            return changerListe(liste, enchaineAvecSuivant ? 'Superset créé' : 'Superset séparé')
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
          <button onClick={quitter}>Quitter</button>
          <button className="principal" onClick={() => setFeuille({ type: 'ajouter' })}>
            Ajouter un exercice
          </button>
        </div>
      </main>
    )
  }

  const lettres = reperes(prevus)
  const page = pageDe(prevus, index)
  const superset = page.fin > page.debut
  const membres = prevus.slice(page.debut, page.fin + 1).map((membre, i) => ({
    index: page.debut + i,
    prevu: membre,
    exercice: exercices.get(membre.exerciceId)!,
    derniere: dernierePerformance(membre.exerciceId, seances, series, seance),
    faites: duJour.filter((s) => s.exerciceId === membre.exerciceId).sort((a, b) => a.ordre - b.ordre),
  }))
  /** Ce que le gros bouton va noter : une série, ou une par exercice du superset. */
  const aFaire = prochainTour(prevus, duJour, page, estSepare, enPlus).map(({ index: i, rang, cote }) => {
    const membre = membres[i - page.debut]!
    const proposee = avecChargeParDefaut(
      membre.exercice,
      preremplir(membre.prevu, membre.derniere?.series ?? [], membre.faites, cote),
    )
    const cle = [membre.exercice.id, membre.faites.length, cote, proposee.charge, proposee.quantite].join('|')
    return { ...membre, rang, cote, cle, saisie: saisies[cle] ?? proposee }
  })
  const suivant = exerciceSuivant(reste, page.fin)

  function compteurs({ exercice: e, cle, cote, saisie }: (typeof aFaire)[number]) {
    return (
      <SaisieSerie
        // Une nouvelle clé remet les compteurs aux valeurs proposées pour la série suivante.
        key={cle}
        exercice={e}
        cote={cote}
        compact={superset}
        saisie={saisie}
        onChange={(nouvelle) => {
          setSaisies({ ...saisies, [cle]: nouvelle })
          if (info?.erreur) setInfo(null)
        }}
      />
    )
  }

  async function valider() {
    if (!exercice) return
    const incomplete = aFaire.find((s) => chargeObligatoire(s.exercice) && s.saisie.charge === undefined)
    if (incomplete) {
      const precision = superset ? ` : ${incomplete.exercice.nom}` : '.'
      setInfo({ texte: `Indique d'abord la charge${precision}`, erreur: true })
      return
    }
    const faiteLe = Date.now()
    const notees = await enregistrerSeries(
      base,
      aFaire.map(({ exercice: e, cote, saisie }) => ({
        seanceId: seance.id,
        exerciceId: e.id,
        ...(saisie.charge !== undefined && { charge: saisie.charge }),
        [e.mesure]: saisie.quantite,
        ...(cote && { cote }),
        echauffement: false,
        faiteLe,
      })),
    )
    setCourantId(exercice.id)
    setEnPlus(false)

    const records = notees.flatMap((serie, i) => {
      const e = aFaire[i]!.exercice
      if (!estNouveauRecord(e, serie, series)) return []
      return `Record : ${superset ? `${e.nom}, ` : ''}${resumerSeries(e, [serie])}`
    })
    const { rang } = aFaire[0]!
    setInfo({
      texte: [
        superset ? `${lettres[index]![0]}, tour ${rang} enregistré` : `${lettres[index]}, série ${rang} enregistrée`,
        ...records,
      ].join('. '),
      annuler: async () => {
        await base.series.bulkDelete(notees.map((s) => s.id))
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

  const aCorriger = correction && duJour.find((s) => s.id === correction.id)
  const passes = membres.every((m) => m.prevu.passe)
  let panneau
  if (aCorriger) {
    panneau = (
      <CorrectionSerie
        key={aCorriger.id}
        exercice={exercices.get(aCorriger.exerciceId)!}
        serie={aCorriger}
        onModifier={(corrigee) => executer(() => corriger(corrigee))}
        onSupprimer={() => executer(() => supprimer(aCorriger))}
        onFini={principal(() => setCorrection(null))}
      />
    )
  } else if (aFaire.length === 0) {
    const reprendre = () =>
      changerListe(
        prevus.map((e, i) => (i >= page.debut && i <= page.fin ? { ...e, passe: false } : e)),
        'Exercice repris',
      )
    panneau = (
      <>
        <button onClick={() => (passes ? executer(reprendre) : setEnPlus(true))}>
          {passes ? 'Le faire quand même' : superset ? 'Faire un tour de plus' : 'Faire une série de plus'}
        </button>
        <button className="principal" onClick={principal(suivant === null ? terminer : () => allerA(suivant))}>
          {suivant === null ? 'Terminer la séance' : 'Exercice suivant'}
        </button>
      </>
    )
  } else {
    const { rang, cote } = aFaire[0]!
    panneau = (
      <>
        {!superset && compteurs(aFaire[0]!)}
        <button className="principal" onClick={principal(valider)}>
          {superset
            ? `Valider le tour ${rang}${aFaire.every((s) => s.cote) ? `, ${cote}` : ''}`
            : `Valider la série ${rang}${cote ? `, ${cote}` : ''}`}
        </button>
      </>
    )
  }

  return (
    <main className="ecran">
      <header className="rangee navigation">
        <button className="mot" onClick={quitter}>
          Quitter
        </button>
        <button aria-label="Exercice précédent" disabled={page.debut === 0} onClick={() => allerA(page.debut - 1)}>
          ‹
        </button>
        <button className="etendu" onClick={() => setFeuille({ type: 'liste' })}>
          {page.rang + 1} sur {page.nombre} · Liste
        </button>
        <button
          aria-label="Exercice suivant"
          disabled={page.fin === prevus.length - 1}
          onClick={() => allerA(page.fin + 1)}
        >
          ›
        </button>
      </header>

      <div className={superset ? 'defile pile' : 'defile'}>
        {seance.date !== dateDuJour() && (
          <div className="carte rangee">
            <span>Séance commencée le {formaterDate(seance.date, dateDuJour())}.</span>
            <button onClick={() => executer(terminer)}>Terminer</button>
          </div>
        )}
        {superset && membres.every((m) => m.faites.length === 0) && (
          <p className="discret">Superset : enchaîne les exercices, puis valide le tour.</p>
        )}
        {membres.map((membre) => {
          const saisie = aFaire.find((s) => s.index === membre.index)
          return (
            <ExerciceDuJour
              key={membre.exercice.id}
              exercice={membre.exercice}
              prevu={membre.prevu}
              derniere={membre.derniere}
              faites={membre.faites}
              aujourdhui={dateDuJour()}
              repere={superset ? lettres[membre.index] : undefined}
              selection={aCorriger?.id}
              onChoisir={(serie) => {
                setCorrection(serie.id === correction?.id ? null : serie)
                setInfo(null)
              }}
            >
              {superset && !aCorriger && saisie && compteurs(saisie)}
            </ExerciceDuJour>
          )
        })}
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
