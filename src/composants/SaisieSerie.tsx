import type { Cote, Exercice } from '../modele/types'
import { TYPES_CHARGE } from '../modele/typesCharge'
import type { Saisie } from '../seance/preremplissage'
import { Compteur } from './Compteur'

const NOM_CHARGE: Partial<Record<Exercice['typeCharge'], string>> = {
  'poids-du-corps': 'Lest',
  assiste: 'Aide',
}

interface Props {
  exercice: Exercice
  saisie: Saisie
  /** Quand l'exercice se note un côté après l'autre. */
  cote?: Cote | null
  /** Charge et reps côte à côte, pour que deux exercices tiennent sur la même page. */
  compact?: boolean
  /** Les reps sont déjà connues : on ne demande que la charge. */
  seulementCharge?: boolean
  onChange: (saisie: Saisie) => void
}

/** Charge et reps (ou secondes) d'une série. */
export function SaisieSerie({ exercice, saisie, cote, compact, seulementCharge, onChange }: Props) {
  const enReps = exercice.mesure === 'reps'
  const avecCharge = exercice.typeCharge !== 'sans-charge'
  const parCote = cote ? `, côté ${cote === 'gauche' ? 'gauche' : 'droit'}` : exercice.parCote ? ' par côté' : ''
  const compteurs = (
    <>
      {avecCharge && (
        <Compteur
          nom={NOM_CHARGE[exercice.typeCharge] ?? 'Charge'}
          valeur={saisie.charge}
          unite={TYPES_CHARGE[exercice.typeCharge].unite}
          pas={exercice.pas}
          min={0}
          onChange={(charge) => onChange({ ...saisie, charge })}
        />
      )}
      {!seulementCharge && (
        <Compteur
          nom={enReps ? 'Reps' : 'Secondes'}
          valeur={saisie.quantite}
          unite={(enReps ? 'reps' : 'secondes') + parCote}
          pas={enReps || saisie.quantite < 10 ? 1 : 5}
          min={1}
          entier
          onChange={(quantite) => onChange({ ...saisie, quantite })}
        />
      )}
    </>
  )
  return compact && avecCharge ? <div className="duo">{compteurs}</div> : compteurs
}
