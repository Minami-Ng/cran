import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { enregistrerExercice, supprimerExercice, usageExercice } from '../base/programme'
import type { Exercice, TypeCharge } from '../modele/types'
import { TYPES_CHARGE } from '../modele/typesCharge'
import { Compteur } from './Compteur'

const GROUPES = ['jambes', 'mollets', 'dos', 'pectoraux', 'épaules', 'bras', 'tronc']

interface Props {
  base: BaseCran
  /** Absent pour une création. */
  exercice?: Exercice
  nomInitial?: string
  onEnregistre: (exercice: Exercice) => void
  onFermer: () => void
}

/** Créer ou modifier un exercice. Seul le nom est obligatoire. */
export function FormulaireExercice({ base, exercice, nomInitial = '', onEnregistre, onFermer }: Props) {
  const [saisie, setSaisie] = useState<Exercice>(
    exercice ?? {
      id: crypto.randomUUID(),
      nom: nomInitial,
      alias: [],
      groupe: '',
      typeCharge: 'halteres',
      mesure: 'reps',
      parCote: false,
      pas: TYPES_CHARGE.halteres.pas,
    },
  )
  const [alias, setAlias] = useState(saisie.alias.join(', '))
  const [erreur, setErreur] = useState('')
  const usage = useLiveQuery(() => usageExercice(base, saisie.id), [base, saisie.id])
  const verrouille = usage?.avecSeries ?? false
  const modifier = (modif: Partial<Exercice>) => {
    setErreur('')
    setSaisie({ ...saisie, ...modif })
  }

  async function essayer(action: () => Promise<void>) {
    try {
      await action()
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "L'enregistrement a échoué.")
    }
  }

  const groupes = saisie.groupe && !GROUPES.includes(saisie.groupe) ? [saisie.groupe, ...GROUPES] : GROUPES

  return (
    <section className="feuille" role="dialog" aria-label={exercice ? 'Modifier un exercice' : 'Créer un exercice'}>
      <header>
        <h2>{exercice ? "Modifier l'exercice" : 'Créer un exercice'}</h2>
        <button onClick={onFermer}>Fermer</button>
      </header>
      <div className="defile pile">
        <label className="pile serree">
          <span>Nom</span>
          <input className="champ" value={saisie.nom} onChange={(e) => modifier({ nom: e.target.value })} />
        </label>

        <label className="pile serree">
          <span>Type de charge</span>
          <select
            className="champ"
            value={saisie.typeCharge}
            disabled={verrouille}
            onChange={(e) => {
              const typeCharge = e.target.value as TypeCharge
              modifier({ typeCharge, pas: TYPES_CHARGE[typeCharge].pas })
            }}
          >
            {Object.entries(TYPES_CHARGE).map(([type, { nom }]) => (
              <option key={type} value={type}>
                {nom}
              </option>
            ))}
          </select>
          {TYPES_CHARGE[saisie.typeCharge].convention && (
            <span className="discret petit">À noter : {TYPES_CHARGE[saisie.typeCharge].convention}</span>
          )}
        </label>

        <div className="puces">
          {(['reps', 'secondes'] as const).map((mesure) => (
            <button
              key={mesure}
              aria-pressed={saisie.mesure === mesure}
              disabled={verrouille}
              onClick={() => modifier({ mesure })}
            >
              {mesure === 'reps' ? 'En reps' : 'En secondes'}
            </button>
          ))}
          <button aria-pressed={saisie.parCote} onClick={() => modifier({ parCote: !saisie.parCote })}>
            Un côté à la fois
          </button>
        </div>
        {verrouille && (
          <p className="discret petit">
            Des séries sont déjà notées : le type de charge et la mesure ne changent plus, pour ne pas mélanger
            l'historique.
          </p>
        )}

        <details>
          <summary>Plus d'options</summary>
          <div className="pile">
            {saisie.typeCharge !== 'sans-charge' && (
              <Compteur
                nom="Pas des boutons"
                valeur={saisie.pas}
                unite="kg"
                aide="à chaque appui sur - ou +"
                pas={0.5}
                min={0.5}
                onChange={(pas) => modifier({ pas })}
              />
            )}
            <label className="pile serree">
              <span>Autres noms, séparés par des virgules</span>
              <input
                className="champ"
                value={alias}
                onChange={(e) => {
                  setAlias(e.target.value)
                  modifier({ alias: e.target.value.split(',') })
                }}
              />
            </label>
            <label className="pile serree">
              <span>Groupe musculaire</span>
              <select className="champ" value={saisie.groupe} onChange={(e) => modifier({ groupe: e.target.value })}>
                <option value="">Non précisé</option>
                {groupes.map((g) => (
                  <option key={g} value={g}>
                    {g[0]!.toUpperCase() + g.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </details>

        {exercice && usage && !usage.utilise && (
          <button
            className="danger"
            onClick={() =>
              essayer(async () => {
                await supprimerExercice(base, exercice.id)
                onFermer()
              })
            }
          >
            Supprimer l'exercice
          </button>
        )}
      </div>
      <div className="bas pile">
        <p aria-live="polite" className="alerte">
          {erreur}
        </p>
        <button
          className="principal"
          onClick={() => essayer(async () => onEnregistre(await enregistrerExercice(base, saisie)))}
        >
          Enregistrer
        </button>
      </div>
    </section>
  )
}
