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
  onChange: (saisie: Saisie) => void
}

/** Charge et reps (ou secondes) d'une série. */
export function SaisieSerie({ exercice, saisie, cote, compact, onChange }: Props) {
  const enReps = exercice.mesure === 'reps'
  const avecCharge = exercice.typeCharge !== 'sans-charge'
  const convention = avecCharge ? TYPES_CHARGE[exercice.typeCharge].convention : undefined
  const parCote = cote ? `côté ${cote === 'gauche' ? 'gauche' : 'droit'}` : exercice.parCote ? 'par côté' : undefined
  const compteurs = (
    <>
      {avecCharge && (
        <Compteur
          nom={NOM_CHARGE[exercice.typeCharge] ?? 'Charge'}
          valeur={saisie.charge}
          unite="kg"
          aide={compact ? undefined : convention}
          pas={exercice.pas}
          min={0}
          onChange={(charge) => onChange({ ...saisie, charge })}
        />
      )}
      <Compteur
        nom={enReps ? 'Reps' : 'Secondes'}
        valeur={saisie.quantite}
        unite={enReps ? 'reps' : 's'}
        aide={compact ? undefined : parCote}
        pas={enReps || saisie.quantite < 10 ? 1 : 5}
        min={1}
        entier
        onChange={(quantite) => onChange({ ...saisie, quantite })}
      />
    </>
  )
  if (!compact) return compteurs

  return (
    <>
      <div className={avecCharge ? 'duo' : undefined}>{compteurs}</div>
      {(convention || parCote) && (
        <p className="discret petit centre">
          {convention && <span>{convention}</span>}
          {convention && parCote && ' · '}
          {parCote && <span>{parCote}</span>}
        </p>
      )}
    </>
  )
}
