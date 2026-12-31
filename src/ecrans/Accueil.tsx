import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { SeanceTerminee } from '../App'
import type { BaseCran } from '../base/base'
import { sauvegarder } from '../base/partage'
import { creerModele } from '../base/programme'
import { derniereSauvegarde, sauvegardeConseillee } from '../base/rappel'
import { demarrerSeance, type Depart } from '../base/seances'
import { dateDuJour, parDate } from '../calculs/dates'
import { formaterDate } from '../calculs/format'
import { EditeurModele } from '../composants/EditeurModele'
import { ImportFichier } from '../composants/ImportFichier'
import type { ModeleSeance } from '../modele/types'
import { seancesDuJour } from '../seance/duJour'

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
  const [edition, setEdition] = useState<ModeleSeance | null>(null)
  const [semaineSansMatch, setSemaineSansMatch] = useState(false)
  const [autresChoix, setAutresChoix] = useState(false)
  const [sauvegarde, setSauvegarde] = useState(derniereSauvegarde)
  const [echec, setEchec] = useState(false)
  const donnees = useLiveQuery(async () => {
    const [modeles, seances, nombreExercices] = await Promise.all([
      base.modeles.orderBy('nom').toArray(),
      base.seances.orderBy('date').toArray(),
      base.exercices.count(),
    ])
    const derniere = seances
      .filter((s) => s.exercices.length > 0)
      .sort(parDate)
      .at(-1)
    return { modeles: modeles.filter((m) => m.exercices.length > 0), seances, derniere, nombreExercices }
  }, [base])
  if (!donnees) return <main className="ecran" />

  if (edition) return <EditeurModele base={base} modele={edition} onFermer={() => setEdition(null)} />

  const { modeles, seances, derniere, nombreExercices } = donnees
  // Une séance qu'on vient de terminer a pu être supprimée depuis l'historique.
  const annonce = terminee && (terminee.nombre === 0 || seances.some((s) => s.id === terminee.id)) ? terminee : null
  const avecSerieEnPlus = [...modeles, ...(derniere ? [derniere] : [])].some((s) =>
    s.exercices.some((e) => e.serieEnPlus),
  )
  const creer = async () => setEdition(await creerModele(base))
  const prevues = seancesDuJour(modeles, dateDuJour())
  const proposees = prevues.length > 0 && !autresChoix ? prevues : modeles

  async function demarrer(depart: Depart) {
    // Demande au navigateur de ne pas effacer les données pour gagner de la place.
    void navigator.storage?.persist?.()
    await demarrerSeance(base, { ...depart, semaineSansMatch })
    onDepart()
  }

  return (
    <main className="ecran accueil">
      <div className="defile pile">
        <h1>Cran</h1>
        {annonce && (
          <div className="carte rangee" role="status">
            <span>
              {annonce.nombre === 0
                ? 'Séance vide, non enregistrée.'
                : `Séance enregistrée : ${annonce.nombre} série${annonce.nombre > 1 ? 's' : ''}.`}
            </span>
            {annonce.nombre > 0 && (
              <button onClick={() => base.seances.update(annonce.id, { terminee: false })}>Reprendre</button>
            )}
          </div>
        )}
        {sauvegardeConseillee(seances, sauvegarde) && (
          <div className="carte rangee">
            <span>
              {echec
                ? "La sauvegarde n'a pas pu être créée."
                : sauvegarde
                  ? `Dernière sauvegarde : le ${formaterDate(dateDuJour(new Date(sauvegarde)), dateDuJour())}.`
                  : "Tes séances n'ont pas encore été sauvegardées."}
            </span>
            <button
              onClick={async () => {
                try {
                  if (await sauvegarder(base)) setSauvegarde(derniereSauvegarde())
                } catch (e) {
                  console.error(e)
                  setEchec(true)
                }
              }}
            >
              Sauvegarder
            </button>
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
            Commence par importer ton programme, un fichier .json qui contient tes exercices et tes séances. Tu peux
            aussi créer ta première séance ici.
          </p>
        )}
      </div>

      <div className="bas pile">
        {nombreExercices === 0 ? (
          <>
            <button onClick={creer}>Créer une séance</button>
            <ImportFichier base={base} libelle="Importer mon programme" principal />
          </>
        ) : (
          <>
            {autresChoix ? (
              <>
                {derniere && (
                  <button onClick={() => demarrer(derniere)}>
                    Refaire la dernière : {derniere.nom} ({formaterDate(derniere.date, dateDuJour())})
                  </button>
                )}
                <div className="puces">
                  <button onClick={() => demarrer({ nom: 'Séance libre', exercices: [] })}>Séance vide</button>
                  {avecSerieEnPlus && (
                    <button aria-pressed={semaineSansMatch} onClick={() => setSemaineSansMatch(!semaineSansMatch)}>
                      Sans match : +1 série
                    </button>
                  )}
                </div>
              </>
            ) : (
              <button className="lien discret" onClick={() => setAutresChoix(true)}>
                Autres choix
              </button>
            )}
            {proposees === prevues && <h2>Aujourd'hui</h2>}
            {proposees.map((m) => (
              <button
                key={m.id}
                className={proposees.length === 1 ? 'principal' : 'modele'}
                onClick={() => demarrer({ ...m, modeleId: m.id })}
              >
                {m.nom}
              </button>
            ))}
            {modeles.length === 0 && (
              <button className="principal" onClick={creer}>
                Créer une séance
              </button>
            )}
          </>
        )}
      </div>
    </main>
  )
}
