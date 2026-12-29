import { useLiveQuery } from 'dexie-react-hooks'
import type { SeanceTerminee } from '../App'
import type { BaseCran } from '../base/base'
import { demarrerSeance } from '../base/seances'
import { dateDuJour } from '../calculs/dates'
import { formaterDate } from '../calculs/format'
import { ImportFichier } from '../composants/ImportFichier'
import type { ExerciceDeSeance } from '../modele/types'

interface Props {
  base: BaseCran
  terminee: SeanceTerminee | null
  onDepart: () => void
}

/**
 * Vrai sur iPhone dans Safari, avant l'installation. Safari et l'app installée ont chacun leurs données :
 * une séance notée ici n'apparaîtrait pas dans l'app.
 */
const aInstaller = () =>
  /iPhone|iPad/.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches

/** Écran d'ouverture quand aucune séance n'est en cours. */
export function Accueil({ base, terminee, onDepart }: Props) {
  const donnees = useLiveQuery(async () => {
    const [modeles, seances, nombreExercices] = await Promise.all([
      base.modeles.orderBy('nom').toArray(),
      base.seances.orderBy('date').toArray(),
      base.exercices.count(),
    ])
    const derniere = seances
      .filter((s) => s.exercices.length > 0)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.creeLe ?? 0) - (b.creeLe ?? 0))
      .at(-1)
    return { modeles, derniere, nombreExercices }
  }, [base])
  if (!donnees) return <main className="ecran" />

  const { modeles, derniere, nombreExercices } = donnees

  async function demarrer(nom: string, exercices: ExerciceDeSeance[], rappel?: string) {
    // Demande au navigateur de ne pas effacer les données pour gagner de la place.
    void navigator.storage?.persist?.()
    await demarrerSeance(base, nom, exercices, rappel)
    onDepart()
  }

  return (
    <main className="ecran accueil">
      <div className="defile pile">
        <h1>Cran</h1>
        {terminee && (
          <div className="carte rangee" role="status">
            <span>
              {terminee.nombre === 0
                ? 'Séance vide, non enregistrée.'
                : `Séance enregistrée : ${terminee.nombre} série${terminee.nombre > 1 ? 's' : ''}.`}
            </span>
            {terminee.nombre > 0 && (
              <button onClick={() => base.seances.update(terminee.id, { terminee: false })}>Reprendre</button>
            )}
          </div>
        )}
        {aInstaller() && (
          <div className="carte pile serree">
            <h2>Installe d'abord Cran</h2>
            <p>Touche Partager, puis « Sur l'écran d'accueil », et ouvre l'app depuis son icône.</p>
            <p className="discret">Ce que tu notes ici, dans Safari, n'apparaîtra pas dans l'app installée.</p>
          </div>
        )}
        {nombreExercices === 0 && (
          <p className="discret">
            Commence par importer ton programme : c'est un fichier .json qui contient tes exercices et tes séances.
          </p>
        )}
      </div>

      <div className="bas pile">
        {nombreExercices === 0 ? (
          <ImportFichier base={base} libelle="Importer mon programme" principal />
        ) : (
          <>
            <button className="discret" onClick={() => demarrer('Séance libre', [])}>
              Séance vide
            </button>
            {derniere && (
              <button onClick={() => demarrer(derniere.nom, derniere.exercices, derniere.rappel)}>
                Refaire la dernière : {derniere.nom} ({formaterDate(derniere.date, dateDuJour())})
              </button>
            )}
            {modeles.map((m) => (
              <button key={m.id} className="principal" onClick={() => demarrer(m.nom, m.exercices, m.rappel)}>
                {m.nom}
              </button>
            ))}
          </>
        )}
      </div>
    </main>
  )
}
