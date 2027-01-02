import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { enregistrerExercice, supprimerExercice, usageExercice } from '../base/programme'
import { GROUPES, avecMajuscule, groupesDe } from '../modele/groupes'
import { estPrecis, musclesDe } from '../modele/muscles'
import type { Exercice, TypeCharge } from '../modele/types'
import { TYPES_CHARGE } from '../modele/typesCharge'
import { Compteur } from './Compteur'

interface Props {
  base: BaseCran
  /** Absent pour une création. */
  exercice?: Exercice
  nomInitial?: string
  /** L'exercice vient de la bibliothèque et n'est pas encore dans mes exercices. */
  nouveau?: boolean
  onEnregistre: (exercice: Exercice) => void
  onFermer: () => void
}

/** `autresGroupes` est toujours écrit, même vide : on sait ainsi que les muscles ont été choisis. */
const avecMuscles = (exercice: Exercice, [groupe = '', ...autresGroupes]: string[]): Exercice => ({
  ...exercice,
  groupe,
  autresGroupes,
})

/** Créer ou modifier un exercice. Seul le nom est obligatoire. */
export function FormulaireExercice({ base, exercice, nomInitial = '', nouveau, onEnregistre, onFermer }: Props) {
  const [saisie, setSaisie] = useState<Exercice>(
    exercice ? avecMuscles(exercice, musclesDe(exercice)) : {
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

  const titre = nouveau ? "Ajouter l'exercice" : exercice ? "Modifier l'exercice" : 'Créer un exercice'
  const choisis = groupesDe(saisie)
  const [principal, ...autres] = choisis
  // Un muscle venu d'un fichier importé reste proposé, même s'il n'est pas dans la liste, et même une fois enlevé :
  // sinon les autres boutons se décaleraient sous le doigt.
  const [importes] = useState(() => choisis.filter((g) => !GROUPES.includes(g)))
  const groupes = [...importes, ...GROUPES]

  /** Le premier muscle choisi est le principal. Le toucher de nouveau l'enlève, et le suivant prend sa place. */
  function basculer(groupe: string) {
    setErreur('')
    // Un muscle précis remplace un mot trop large, comme « jambes ».
    const restants = choisis.includes(groupe) ? choisis.filter((g) => g !== groupe) : [...choisis.filter(estPrecis), groupe]
    setSaisie(avecMuscles(saisie, restants))
  }

  return (
    <section className="feuille" role="dialog" aria-label={titre}>
      <header>
        <h2>{titre}</h2>
        <button onClick={onFermer}>Fermer</button>
      </header>
      <div className="defile pile">
        <label className="pile serree">
          <span>Nom</span>
          <input className="champ" value={saisie.nom} onChange={(e) => modifier({ nom: e.target.value })} />
        </label>

        <section className="pile serree">
          <h3>Muscles</h3>
          <p className="discret petit">
            {!principal
              ? 'Touche le muscle principal, puis les autres.'
              : estPrecis(principal)
                ? `Principal : ${principal}${autres.length ? `. Aussi : ${autres.join(', ')}` : ''}`
                : `« ${avecMajuscule(principal)} » est trop large : touche le muscle principal.`}
          </p>
          <div className="puces muscles">
            {groupes.map((g) => (
              <button key={g} aria-pressed={choisis.includes(g)} onClick={() => basculer(g)}>
                {avecMajuscule(g)}
              </button>
            ))}
          </div>
        </section>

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
                unite="kg à chaque appui"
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
          </div>
        </details>

        {exercice && !nouveau && usage && !usage.utilise && (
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
          {nouveau ? 'Ajouter à mes exercices' : "Enregistrer l'exercice"}
        </button>
      </div>
    </section>
  )
}
