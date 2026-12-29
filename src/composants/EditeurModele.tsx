import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { enregistrerModele, nettoyerModele } from '../base/programme'
import type { Exercice, ExercicePrevu, ModeleSeance } from '../modele/types'
import { ajouter, deplacer, reperes } from '../seance/deroulement'
import { ChoixExercice } from './ChoixExercice'
import { Compteur } from './Compteur'

interface Props {
  base: BaseCran
  modele: ModeleSeance
  onFermer: () => void
}

/** Modifier un modèle de séance. Chaque changement est enregistré tout de suite. */
export function EditeurModele({ base, modele: initial, onFermer }: Props) {
  const [modele, setModele] = useState(initial)
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [ajout, setAjout] = useState(false)
  const [suppression, setSuppression] = useState(false)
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
    enregistrerModele(base, nouveau).catch((e) => {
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
    if (!prevus.some((e) => e.exerciceId === exercice.id)) {
      modifier({ exercices: ajouter(prevus, Math.max(0, prevus.length - 1), exercice) })
    }
    setOuvert(exercice.id)
    setAjout(false)
  }

  if (ajout) {
    return (
      <ChoixExercice
        base={base}
        titre="Ajouter un exercice"
        exercices={liste}
        onChoix={choisir}
        onFermer={() => setAjout(false)}
      />
    )
  }

  return (
    <section className="feuille" role="dialog" aria-label="Modifier une séance">
      <header>
        <h2>Modifier la séance</h2>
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
        <label className="pile serree">
          <span>Nom</span>
          <input className="champ" value={modele.nom} onChange={(e) => modifier({ nom: e.target.value })} />
        </label>
        <div className="pile serree">
          {prevus.map((prevu, i) => {
            const exercice = exercices.get(prevu.exerciceId)
            const actif = ouvert === prevu.exerciceId
            return (
              <div key={prevu.exerciceId} className={actif ? 'carte pile' : undefined}>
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
                    onRetirer={() => retirer(i)}
                  />
                )}
              </div>
            )
          })}
          {prevus.length === 0 && <p className="discret">Aucun exercice pour l'instant.</p>}
        </div>
        <label className="pile serree">
          <span>Rappel affiché au début (échauffement...)</span>
          <textarea
            className="champ"
            rows={3}
            value={modele.rappel ?? ''}
            onChange={(e) => modifier({ rappel: e.target.value || undefined })}
          />
        </label>
        {suppression ? (
          <div className="carte pile">
            <p>Supprimer ce modèle ? Tes séances déjà notées restent dans l'app.</p>
            <button
              className="danger"
              onClick={async () => {
                await base.modeles.delete(modele.id)
                onFermer()
              }}
            >
              Supprimer le modèle
            </button>
            <button className="lien" onClick={() => setSuppression(false)}>
              Annuler
            </button>
          </div>
        ) : (
          <button className="danger" onClick={() => setSuppression(true)}>
            Supprimer ce modèle
          </button>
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
        <button className="principal" onClick={() => setAjout(true)}>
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
        unite={enReps ? 'reps' : 's'}
        aide="au minimum"
        pas={pas}
        min={1}
        entier
        onChange={(cibleMin) => onModifier({ cibleMin, cibleMax: Math.max(cibleMin, prevu.cibleMax) })}
      />
      <Compteur
        nom="Maximum"
        valeur={prevu.cibleMax}
        unite={enReps ? 'reps' : 's'}
        aide="au maximum"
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
            Enchaîner avec le suivant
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
              unite="kg"
              aide="proposée la première fois"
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
        <button className="danger" onClick={props.onRetirer}>
          Retirer
        </button>
      </div>
    </>
  )
}
