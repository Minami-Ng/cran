import { useRef, useState } from 'react'
import type { SeanceTerminee } from '../App'
import { enregistrerSeries, type BaseCran } from '../base/base'
import { enregistrerModele } from '../base/programme'
import {
  abandonnerSeance,
  corrigerSerie,
  modifierSeance,
  modifierSeanceOuverte,
  terminerSeance,
  type EtatSeance,
} from '../base/seances'
import { progresDeLaSeance } from '../calculs/bilan'
import { atteint, texteObjectif } from '../calculs/objectif'
import { dateDuJour } from '../calculs/dates'
import { formaterDate, resumerSeries } from '../calculs/format'
import { estNouveauRecord } from '../calculs/records'
import { ChoixExercice } from '../composants/ChoixExercice'
import { Depart } from '../composants/Depart'
import { EditeurModele } from '../composants/EditeurModele'
import { ExerciceDuJour } from '../composants/ExerciceDuJour'
import { FinDeSeance } from '../composants/FinDeSeance'
import { Icone } from '../composants/Icone'
import { ListeExercices } from '../composants/ListeExercices'
import { Quitter } from '../composants/Quitter'
import { SaisieSerie } from '../composants/SaisieSerie'
import { CorrectionSerie, DELAI_ANTI_REBOND } from '../composants/Series'
import type { Exercice, ExerciceDeSeance, ModeleSeance, Serie } from '../modele/types'
import { chargeObligatoire } from '../modele/validation'
import {
  ajouter,
  deplacer,
  exerciceSuivant,
  indexDeReprise,
  pageDe,
  pagesDe,
  prochainTour,
  remplacer,
  reperes,
  restantes,
} from '../seance/deroulement'
import { aGarder } from '../seance/garder'
import { avecChargeParDefaut, dernierePerformance, preremplir, type Saisie } from '../seance/preremplissage'

interface Info {
  texte: string
  /** Records battus, ou objectifs atteints, à l'instant. */
  records?: string[]
  erreur?: boolean
  annuler?: () => Promise<unknown>
}

type Feuille = { type: 'liste' | 'quitter' | 'ajouter' | 'fin' } | { type: 'remplacer'; index: number }

interface Props {
  base: BaseCran
  etat: EtatSeance
  onTerminee: (terminee: SeanceTerminee) => void
  /** Revenir à l'accueil sans terminer. */
  onPause: () => void
}

export function SeanceEnCours({ base, etat, onTerminee, onPause }: Props) {
  const { seance, exercices, seances, series, modele } = etat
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
  /** La séance du programme telle qu'elle était, si les changements du jour viennent d'y être gardés. */
  const [modeleAvant, setModeleAvant] = useState<ModeleSeance | null>(null)
  /** Séance ouverte dans l'éditeur, avant de commencer. */
  const [edition, setEdition] = useState<{ modele: ModeleSeance; duProgramme: boolean } | null>(null)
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
    // « Annuler » ne vaut que pour ce qu'on a sous les yeux.
    setInfo(null)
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

  /** La page de fin s'ouvre d'abord : c'est elle qui enregistre. Sans aucune série, il n'y a rien à montrer. */
  const terminer = () => (duJour.length > 0 ? setFeuille({ type: 'fin' }) : enregistrer())

  async function enregistrer() {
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

  if (!seance.echauffementFait && duJour.length === 0) {
    // Conforme au programme : on modifie les deux. Sinon (séance vide, ou « refaire la dernière »), seulement celle du jour.
    const modifierLaSeance = () =>
      setEdition(
        modele && !aGarder(modele.exercices, prevus)
          ? { modele, duProgramme: true }
          : {
              modele: { id: seance.id, nom: seance.nom, rappel: seance.rappel, exercices: prevus },
              duProgramme: false,
            },
      )
    if (edition) {
      return (
        <EditeurModele
          base={base}
          modele={edition.modele}
          duProgramme={edition.duProgramme}
          onEnregistrer={(contenu) => modifierSeanceOuverte(base, seance, contenu, edition.duProgramme)}
          onFermer={() => setEdition(null)}
          onSupprimee={quitter}
        />
      )
    }
    return (
      <Depart
        seance={seance}
        onArrivee={(heureDebut) => executer(() => modifierSeance(base, seance.id, { heureDebut }))}
        onCommencer={principal(async () => void (await base.seances.update(seance.id, { echauffementFait: true })))}
        onQuitter={quitter}
        onModifier={modifierLaSeance}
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
        onTerminer={terminer}
        onAbandonner={() =>
          executer(async () => {
            const abandon = await abandonnerSeance(base, seance)
            onTerminee({ id: seance.id, nombre: duJour.length, abandon })
          })
        }
      />
    )
  }
  if (feuille?.type === 'fin') {
    const liste = modele && aGarder(modele.exercices, prevus)
    return (
      <FinDeSeance
        seance={seance}
        nombreSeries={duJour.length}
        nombreExercices={new Set(duJour.map((s) => s.exerciceId)).size}
        progres={progresDeLaSeance(etat, seance)}
        onHeure={(heures) => executer(() => modifierSeance(base, seance.id, heures))}
        onNote={(note) => executer(() => modifierSeance(base, seance.id, { note: note || undefined }))}
        changements={
          modele && (liste || modeleAvant)
            ? {
                gardes: !liste,
                onGarder: () =>
                  executer(async () => {
                    await enregistrerModele(base, { ...modele, exercices: liste! })
                    setModeleAvant(modeleAvant ?? modele)
                  }),
                onAnnuler: () =>
                  executer(async () => {
                    await base.modeles.put(modeleAvant!)
                    setModeleAvant(null)
                  }),
              }
            : undefined
        }
        onRetour={() => setFeuille(null)}
        onEnregistrer={principal(enregistrer)}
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
        onSeries={(i, nombre) =>
          executer(async () => void (await base.seances.update(seance.id, { exercices: prevus.with(i, { ...prevus[i]!, series: nombre }) })))
        }
        onRemplacer={(i) => setFeuille({ type: 'remplacer', index: i })}
        estSepare={estSepare}
        onSeparer={(id) => setSepares({ ...separes, [id]: !estSepare(id) })}
        onAjouter={() => setFeuille({ type: 'ajouter' })}
        onTerminer={terminer}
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
    const notees = await enregistrerSeries(
      base,
      aFaire.map(({ exercice: e, cote, saisie }) => ({
        seanceId: seance.id,
        exerciceId: e.id,
        ...(saisie.charge !== undefined && { charge: saisie.charge }),
        [e.mesure]: saisie.quantite,
        ...(cote && { cote }),
        echauffement: false,
      })),
    )
    setCourantId(exercice.id)
    setEnPlus(false)

    const records = notees.flatMap((serie, i) => {
      const e = aFaire[i]!.exercice
      if (atteint(e, serie) && !series.some((s) => s.exerciceId === e.id && atteint(e, s))) {
        return `Objectif atteint : ${superset ? `${e.nom}, ` : ''}${texteObjectif(e, e.objectif!)}`
      }
      if (!estNouveauRecord(e, serie, series)) return []
      return `Record : ${superset ? `${e.nom}, ` : ''}${resumerSeries(e, [serie])}`
    })
    setInfo({
      texte: `Série ${aFaire[0]!.rang} enregistrée`,
      records,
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
          {passes ? 'Le faire quand même' : 'Faire une série de plus'}
        </button>
        <button className="principal" onClick={principal(suivant === null ? terminer : () => allerA(suivant))}>
          {suivant === null ? (
            'Terminer la séance'
          ) : (
            <>
              Exercice suivant{' '}
              <span className="precision">{exercices.get(prevus[suivant]!.exerciceId)?.nom}</span>
            </>
          )}
        </button>
      </>
    )
  } else {
    const { rang, cote } = aFaire[0]!
    panneau = (
      <>
        {!superset && compteurs(aFaire[0]!)}
        <button className="principal" onClick={principal(valider)}>
          Valider la série {rang}
          {cote && aFaire.every((s) => s.cote) && `, ${cote}`}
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
          <Icone nom="precedent" />
        </button>
        <button className="etendu" onClick={() => setFeuille({ type: 'liste' })}>
          {page.rang + 1} sur {page.nombre} · Liste
        </button>
        <button
          aria-label="Exercice suivant"
          disabled={page.fin === prevus.length - 1}
          onClick={() => allerA(page.fin + 1)}
        >
          <Icone nom="suivant" />
        </button>
      </header>
      <div className="avancement" aria-hidden="true">
        {pagesDe(prevus).map(({ debut, fin }) => (
          <span
            key={debut}
            className={
              debut === page.debut ? 'ici' : reste.slice(debut, fin + 1).every((r) => r === 0) ? 'fait' : undefined
            }
          />
        ))}
      </div>

      <div className={superset ? 'defile pile' : 'defile'}>
        {seance.date !== dateDuJour() && (
          <div className="carte rangee">
            <span>Séance commencée le {formaterDate(seance.date, dateDuJour())}.</span>
            <button onClick={terminer}>Terminer</button>
          </div>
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
            {info?.records?.map((record) => (
              <strong key={record} className="mieux">
                {record}
              </strong>
            ))}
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
