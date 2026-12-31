import type { Progres } from '../calculs/bilan'
import { dureeEnMinutes, formaterDuree } from '../calculs/heures'
import type { Seance } from '../modele/types'
import { ChampHeure } from './ChampHeure'
import { Dash } from './Dash'

/** Au-delà, la page redeviendrait une liste. */
const PROGRES_AFFICHES = 3

interface Props {
  seance: Seance
  nombreSeries: number
  nombreExercices: number
  progres: Progres[]
  onHeure: (modif: Pick<Seance, 'heureDebut' | 'heureFin'>) => void
  onNote: (note: string) => void
  /** La liste a changé pendant la séance : la garder dans le programme, ou revenir dessus. Absent si rien n'a changé. */
  changements?: { gardes: boolean; onGarder: () => void; onAnnuler: () => void }
  onRetour: () => void
  onEnregistrer: () => void
}

/** Dernière page d'une séance : l'essentiel en trois chiffres, ce qui a progressé, et les heures à choisir. */
export function FinDeSeance({ seance, nombreSeries, nombreExercices, progres, changements, ...actions }: Props) {
  const duree = dureeEnMinutes(seance)
  const enPlus = progres.length - PROGRES_AFFICHES
  return (
    <section className="feuille" role="dialog" aria-label="Fin de la séance">
      <div className="defile pile">
        <Dash scene="bond" />
        <div className="centre">
          <h1>Bien joué !</h1>
          <p className="discret">La régularité bat le talent.</p>
        </div>
        <div className="chiffres">
          <Chiffre valeur={String(nombreSeries)} nom={nombreSeries > 1 ? 'séries' : 'série'} />
          <Chiffre valeur={String(nombreExercices)} nom={nombreExercices > 1 ? 'exercices' : 'exercice'} />
          <Chiffre valeur={duree === null ? '–' : formaterDuree(duree)} nom="durée" />
        </div>
        {progres.length > 0 && (
          <section className="pile serree">
            <h2>Mieux que la dernière fois</h2>
            <p className="etiquettes">
              {progres.slice(0, PROGRES_AFFICHES).map(({ exercice, gain }) => (
                <span key={exercice.id}>
                  {exercice.nom} <strong>{gain}</strong>
                </span>
              ))}
              {enPlus > 0 && <span>et {enPlus} de plus</span>}
            </p>
          </section>
        )}
        {changements && (
          <div className="carte rangee" role="status">
            <span>{changements.gardes ? 'Programme mis à jour.' : 'Séance modifiée.'}</span>
            {changements.gardes ? (
              <button onClick={changements.onAnnuler}>Annuler</button>
            ) : (
              <button onClick={changements.onGarder}>Garder pour la suite</button>
            )}
          </div>
        )}
        <div className="paire">
          <ChampHeure
            nom="Arrivée"
            valeur={seance.heureDebut}
            onChange={(heureDebut) => actions.onHeure({ heureDebut })}
          />
          <ChampHeure nom="Fin" valeur={seance.heureFin} maintenant onChange={(heureFin) => actions.onHeure({ heureFin })} />
        </div>
        <details>
          <summary>{seance.note ? 'Ma note' : 'Ajouter une note'}</summary>
          <textarea
            className="champ"
            rows={3}
            aria-label="Note de la séance"
            defaultValue={seance.note}
            onChange={(e) => actions.onNote(e.target.value)}
          />
        </details>
      </div>
      <div className="bas pile">
        <button className="lien discret" onClick={actions.onRetour}>
          Revenir à la séance
        </button>
        <button className="principal" onClick={actions.onEnregistrer}>
          Enregistrer la séance
        </button>
      </div>
    </section>
  )
}

function Chiffre({ valeur, nom }: { valeur: string; nom: string }) {
  return (
    <p className="carte">
      <strong>{valeur}</strong>
      <span className="discret petit">{nom}</span>
    </p>
  )
}
