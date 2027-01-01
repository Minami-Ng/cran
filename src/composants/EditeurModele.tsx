import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { NOM_NOUVEAU, enregistrerModele, jamaisRemplie, nettoyerModele } from '../base/programme'
import type { Exercice, ExercicePrevu, ModeleSeance } from '../modele/types'
import { ajouter, deplacer, remplacer, reperes } from '../seance/deroulement'
import { jourDe } from '../seance/duJour'
import { ChoixExercice } from './ChoixExercice'
import { Compteur } from './Compteur'
import { ChoixJour } from './MesJours'
import { Suppression } from './Suppression'

interface Props {
  base: BaseCran
  modele: ModeleSeance
  /** Où écrire chaque changement. Par défaut : dans le programme. */
  onEnregistrer?: (modele: ModeleSeance) => Promise<void>
  /** Faux si la séance ne vient pas du programme : il n'y a alors rien à en supprimer. */
  duProgramme?: boolean
  onFermer: () => void
  onSupprimee?: () => void
}

/** Créer ou modifier une séance : son nom, ses exercices, son échauffement. Chaque changement est enregistré tout de suite. */
export function EditeurModele(props: Props) {
  const { base, modele: initial, onFermer, duProgramme = true, onSupprimee = onFermer } = props
  const { onEnregistrer = (m: ModeleSeance) => enregistrerModele(base, m) } = props
  const [creation] = useState(() => jamaisRemplie(initial))
  const [modele, setModele] = useState(initial)
  const [nom, setNom] = useState(initial.nom === NOM_NOUVEAU ? '' : initial.nom)
  const [ouvert, setOuvert] = useState<string | null>(null)
  /** Choix d'un exercice : en ajouter un, ou remplacer celui de ce rang. */
  const [choix, setChoix] = useState<'ajout' | number | null>(null)
  const [info, setInfo] = useState<{ texte: string; erreur?: boolean; annuler?: ExercicePrevu[] } | null>(null)
  const liste = useLiveQuery(() => base.exercices.toArray(), [base])
  if (!liste) return <main className="ecran" />

  const exercices = new Map(liste.map((e) => [e.id, e]))
  const prevus = modele.exercices
  const lettres = reperes(prevus)

  function modifier(modif: Partial<ModeleSeance>) {
    const nouveau = { ...modele, ...modif }
    setModele(nouveau)
    setInfo(null)
    onEnregistrer(nouveau).catch((e) => {
      console.error(e)
      setInfo({ texte: "Non enregistré. Ferme l'app et réessaie.", erreur: true })
    })
  }
  const modifierPrevu = (i: number, modif: Partial<ExercicePrevu>) =>
    modifier({ exercices: prevus.with(i, { ...prevus[i]!, ...modif }) })

  function retirer(i: number) {
    modifier({ exercices: prevus.toSpliced(i, 1) })
    setInfo({ texte: `Retiré : ${exercices.get(prevus[i]!.exerciceId)?.nom ?? 'exercice'}`, annuler: prevus })
  }

  function choisir(exercice: Exercice) {
    setOuvert(exercice.id)
    setChoix(null)
    if (prevus.some((e) => e.exerciceId === exercice.id)) {
      setInfo({ texte: 'Déjà dans la séance.' })
    } else if (typeof choix === 'number') {
      const ancien = exercices.get(prevus[choix]!.exerciceId)
      modifier({ exercices: remplacer(prevus, choix, ancien ?? exercice, exercice, 0) })
      setInfo({ texte: `Remplacé : ${ancien?.nom ?? 'exercice'}`, annuler: prevus })
    } else {
      modifier({ exercices: ajouter(prevus, Math.max(0, prevus.length - 1), exercice) })
    }
  }

  if (choix !== null) {
    return (
      <ChoixExercice
        base={base}
        titre={choix === 'ajout' ? 'Ajouter un exercice' : 'Remplacer par'}
        exercices={liste}
        onChoix={choisir}
        aRemplacer={choix === 'ajout' ? undefined : exercices.get(prevus[choix]!.exerciceId)}
        dansLaSeance={prevus.map((e) => e.exerciceId)}
        onFermer={() => setChoix(null)}
      />
    )
  }

  return (
    <section className="feuille" role="dialog" aria-label={creation ? 'Nouvelle séance' : 'Modifier la séance'}>
      <header>
        <h2>{creation ? 'Nouvelle séance' : 'Modifier la séance'}</h2>
        <button
          onClick={async () => {
            await nettoyerModele(base, modele)
            onFermer()
          }}
        >
          Terminé
        </button>
      </header>
      <div className="defile pile">
        {!duProgramme && <p className="discret">Pour cette fois seulement : ton programme ne change pas.</p>}
        <label className="pile serree">
          <span>Nom de la séance</span>
          <input
            className="champ"
            placeholder="Exemple : Haut du corps"
            value={nom}
            onChange={(e) => {
              setNom(e.target.value)
              modifier({ nom: e.target.value.trim() || NOM_NOUVEAU })
            }}
          />
        </label>
        {duProgramme && (
          <div className="pile serree">
            <span>Jour où l'app la propose, si tu veux</span>
            <ChoixJour nom="Jour de la séance" jour={jourDe(modele)} onChange={(jour) => modifier({ jour })} />
          </div>
        )}
        <div className="pile serree">
          {prevus.map((prevu, i) => {
            const exercice = exercices.get(prevu.exerciceId)
            const actif = ouvert === prevu.exerciceId
            return (
              <div key={prevu.exerciceId} className={[actif && 'carte pile', lettres[i]!.length > 1 && 'en-superset'].filter(Boolean).join(' ')}>
                <button
                  className="ligne"
                  aria-expanded={actif}
                  onClick={() => setOuvert(actif ? null : prevu.exerciceId)}
                >
                  <span>
                    <span className="repere">{lettres[i]}</span> {exercice?.nom ?? prevu.exerciceId}
                  </span>
                  <span className="discret">
                    {prevu.series} x {prevu.cibleMin === prevu.cibleMax ? '' : `${prevu.cibleMin}-`}
                    {prevu.cibleMax}
                    {exercice?.mesure === 'secondes' && ' s'}
                  </span>
                </button>
                {actif && exercice && (
                  <DetailPrevu
                    exercice={exercice}
                    prevu={prevu}
                    dernier={i === prevus.length - 1}
                    onModifier={(modif) => modifierPrevu(i, modif)}
                    onDeplacer={(sens) => modifier({ exercices: deplacer(prevus, i, sens) })}
                    onRemplacer={() => setChoix(i)}
                    onRetirer={() => retirer(i)}
                  />
                )}
              </div>
            )
          })}
          {prevus.length === 0 && <p className="discret">Aucun exercice pour l'instant.</p>}
        </div>
        <label className="pile serree">
          <span>Échauffement, une étape par ligne</span>
          <textarea
            className="champ"
            rows={5}
            value={modele.rappel ?? ''}
            onChange={(e) => modifier({ rappel: e.target.value || undefined })}
          />
        </label>
        {duProgramme && !creation && (
          <Suppression
            libelle="Supprimer du programme"
            question="Supprimer cette séance du programme ? Ce que tu as déjà noté reste dans l'historique."
            confirmation="Oui, supprimer du programme"
            onSupprimer={async () => {
              await base.modeles.delete(modele.id)
              onSupprimee()
            }}
          />
        )}
      </div>
      <div className="bas pile">
        {info && (
          <div className="info">
            <span aria-live="polite" className={info.erreur ? 'alerte' : 'discret'}>
              {info.texte}
            </span>
            {info.annuler && <button onClick={() => modifier({ exercices: info.annuler! })}>Annuler</button>}
          </div>
        )}
        <button className="principal" onClick={() => setChoix('ajout')}>
          Ajouter un exercice
        </button>
      </div>
    </section>
  )
}

function DetailPrevu(props: {
  exercice: Exercice
  prevu: ExercicePrevu
  dernier: boolean
  onModifier: (modif: Partial<ExercicePrevu>) => void
  onDeplacer: (sens: -1 | 1) => void
  onRemplacer: () => void
  onRetirer: () => void
}) {
  const { exercice, prevu, onModifier } = props
  const enReps = exercice.mesure === 'reps'
  const pas = enReps || prevu.cibleMin < 10 ? 1 : 5
  const texte = (cle: 'effort' | 'tempo' | 'consigne', nom: string, exemple: string) => (
    <label className="pile serree">
      <span>{nom}</span>
      <input
        className="champ"
        placeholder={exemple}
        value={prevu[cle] ?? ''}
        onChange={(e) => onModifier({ [cle]: e.target.value || undefined })}
      />
    </label>
  )

  return (
    <>
      <Compteur
        nom="Séries"
        valeur={prevu.series}
        unite={prevu.series > 1 ? 'séries' : 'série'}
        pas={1}
        min={1}
        entier
        onChange={(series) => onModifier({ series })}
      />
      <Compteur
        nom="Minimum"
        valeur={prevu.cibleMin}
        unite={`${enReps ? 'reps' : 'secondes'} au minimum`}
        pas={pas}
        min={1}
        entier
        onChange={(cibleMin) => onModifier({ cibleMin, cibleMax: Math.max(cibleMin, prevu.cibleMax) })}
      />
      <Compteur
        nom="Maximum"
        valeur={prevu.cibleMax}
        unite={`${enReps ? 'reps' : 'secondes'} au maximum`}
        pas={pas}
        min={1}
        entier
        onChange={(cibleMax) => onModifier({ cibleMax, cibleMin: Math.min(cibleMax, prevu.cibleMin) })}
      />
      <div className="puces">
        {!props.dernier && (
          <button
            aria-pressed={prevu.enchaineAvecSuivant === true}
            onClick={() => onModifier({ enchaineAvecSuivant: !prevu.enchaineAvecSuivant })}
          >
            Superset avec le suivant
          </button>
        )}
        <button
          aria-pressed={prevu.serieEnPlus === true}
          onClick={() => onModifier({ serieEnPlus: !prevu.serieEnPlus })}
        >
          +1 série sans match
        </button>
      </div>
      <details>
        <summary>Charge de départ, effort, tempo, consigne</summary>
        <div className="pile">
          {exercice.typeCharge !== 'sans-charge' && (
            <Compteur
              nom="Charge de départ"
              valeur={prevu.chargeDepart}
              unite="kg la première fois"
              pas={exercice.pas}
              min={0}
              onChange={(charge) => onModifier({ chargeDepart: charge || undefined })}
            />
          )}
          {texte('effort', 'Effort', 'RIR 2')}
          {texte('tempo', 'Tempo', '3-1-1-0')}
          {texte('consigne', 'Consigne', 'Une phrase courte')}
        </div>
      </details>
      <div className="puces">
        <button onClick={() => props.onDeplacer(-1)}>Monter</button>
        <button onClick={() => props.onDeplacer(1)}>Descendre</button>
        <button onClick={props.onRemplacer}>Remplacer</button>
        <button className="danger" onClick={props.onRetirer}>
          Retirer
        </button>
      </div>
    </>
  )
}
