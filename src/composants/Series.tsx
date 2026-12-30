import { useRef, useState } from 'react'
import { resumerSeries } from '../calculs/format'
import type { Exercice, Serie } from '../modele/types'
import { parRang } from '../seance/deroulement'
import type { Saisie } from '../seance/preremplissage'
import { SaisieSerie } from './SaisieSerie'

/** Un second appui plus rapide que cela est un rebond du doigt, pas un choix. */
export const DELAI_ANTI_REBOND = 600

/** Les séries notées d'un exercice. Toucher une série permet de la corriger. */
export function GrilleSeries(props: {
  exercice: Exercice
  series: Serie[]
  selection?: string
  onChoisir: (serie: Serie) => void
  /** Ajoute un dernier bouton « + Série ». */
  onAjouter?: () => void
}) {
  const { exercice, series, onAjouter } = props
  const rangs = parRang(series)
  return (
    <div className="series">
      {series.map((serie) => {
        const nom = serie.echauffement ? 'Échauffement' : `Série ${rangs.findIndex((r) => r.includes(serie)) + 1}`
        return (
          <button key={serie.id} aria-pressed={serie.id === props.selection} onClick={() => props.onChoisir(serie)}>
            <span className="discret petit">{nom}</span>
            <span>{resumerSeries(exercice, [serie])}</span>
          </button>
        )
      })}
      {onAjouter && (
        <button className="ajout" aria-label={`Ajouter une série : ${exercice.nom}`} onClick={onAjouter}>
          + Série
        </button>
      )}
    </div>
  )
}

/** Saisie d'une nouvelle série, avec les valeurs déjà proposées. */
export function NouvelleSerie(props: {
  exercice: Exercice
  initiale: Saisie
  libelle: string
  separe?: boolean
  /** Absent quand on ne peut pas changer : il reste un côté à faire, ou la séance est déjà passée. */
  onSeparer?: () => void
  onModifier?: () => void
  onValider: (saisie: Saisie, echauffement: boolean) => void
}) {
  const { exercice, initiale } = props
  const chargeZero = exercice.typeCharge === 'poids-du-corps' || exercice.typeCharge === 'assiste'
  const [saisie, setSaisie] = useState<Saisie>({
    ...initiale,
    charge: initiale.charge ?? (chargeZero ? 0 : undefined),
  })
  const [echauffement, setEchauffement] = useState(false)

  return (
    <>
      <SaisieSerie
        exercice={exercice}
        saisie={saisie}
        onChange={(nouvelle) => {
          setSaisie(nouvelle)
          props.onModifier?.()
        }}
      />
      <div className="puces">
        {exercice.typeCharge !== 'sans-charge' && (
          <button aria-pressed={echauffement} onClick={() => setEchauffement(!echauffement)}>
            Échauffement
          </button>
        )}
        {exercice.parCote && props.onSeparer && (
          <button aria-pressed={props.separe} onClick={props.onSeparer}>
            Côtés séparés
          </button>
        )}
      </div>
      <button className="principal" onClick={() => props.onValider(saisie, echauffement)}>
        {echauffement ? "Valider l'échauffement" : props.libelle}
      </button>
    </>
  )
}

/** Correction d'une série déjà notée. Chaque changement est transmis tout de suite. */
export function CorrectionSerie(props: {
  exercice: Exercice
  serie: Serie
  onModifier: (corrigee: Serie) => void
  onSupprimer: () => void
  /** Dans l'historique, la suppression ne s'annule pas : elle demande un second appui. */
  confirmer?: boolean
  onFini: () => void
}) {
  const { exercice } = props
  // Copie locale : deux appuis rapides sur + partent toujours de la dernière valeur affichée.
  const [serie, setSerie] = useState(props.serie)
  const [confirmation, setConfirmation] = useState(false)
  const demandeLe = useRef(0)

  function modifier(modif: Partial<Serie>) {
    const corrigee = { ...serie, ...modif }
    setSerie(corrigee)
    setConfirmation(false)
    props.onModifier(corrigee)
  }

  function supprimer() {
    if (props.confirmer && !confirmation) {
      demandeLe.current = performance.now()
      setConfirmation(true)
    } else if (!props.confirmer || performance.now() - demandeLe.current >= DELAI_ANTI_REBOND) {
      props.onSupprimer()
    }
  }

  return (
    <>
      <SaisieSerie
        exercice={exercice}
        saisie={{ charge: serie.charge, quantite: serie.reps ?? serie.secondes ?? 1 }}
        onChange={({ charge, quantite }) =>
          modifier({ ...(charge !== undefined && { charge }), [exercice.mesure]: quantite })
        }
      />
      <div className="puces">
        {exercice.typeCharge !== 'sans-charge' && (
          <button aria-pressed={serie.echauffement} onClick={() => modifier({ echauffement: !serie.echauffement })}>
            Échauffement
          </button>
        )}
        <button className="danger" onClick={supprimer}>
          {confirmation ? 'Oui, supprimer' : 'Supprimer la série'}
        </button>
      </div>
      <button className="principal" onClick={props.onFini}>
        Correction terminée
      </button>
    </>
  )
}
