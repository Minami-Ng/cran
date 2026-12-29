import type { Exercice } from '../modele/types'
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
  onChange: (saisie: Saisie) => void
}

/** Charge et reps (ou secondes) d'une série. */
export function SaisieSerie({ exercice, saisie, onChange }: Props) {
  const enReps = exercice.mesure === 'reps'
  return (
    <>
      {exercice.typeCharge !== 'sans-charge' && (
        <Compteur
          nom={NOM_CHARGE[exercice.typeCharge] ?? 'Charge'}
          valeur={saisie.charge}
          unite="kg"
          aide={TYPES_CHARGE[exercice.typeCharge].convention}
          pas={exercice.pas}
          min={0}
          onChange={(charge) => onChange({ ...saisie, charge })}
        />
      )}
      <Compteur
        nom={enReps ? 'Reps' : 'Secondes'}
        valeur={saisie.quantite}
        unite={enReps ? 'reps' : 's'}
        aide={exercice.parCote ? 'par côté' : undefined}
        pas={enReps || saisie.quantite < 10 ? 1 : 5}
        min={1}
        entier
        onChange={(quantite) => onChange({ ...saisie, quantite })}
      />
    </>
  )
}
