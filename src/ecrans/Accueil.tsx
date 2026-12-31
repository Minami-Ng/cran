import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { SeanceTerminee } from '../App'
import type { BaseCran } from '../base/base'
import { sauvegarder } from '../base/partage'
import { creerModele } from '../base/programme'
import { derniereSauvegarde, sauvegardeConseillee } from '../base/rappel'
import { demarrerSeance, retablirSeance, type Depart } from '../base/seances'
import { dateDuJour, parDate } from '../calculs/dates'
import { formaterDate } from '../calculs/format'
import { Dash } from '../composants/Dash'
import { EditeurModele } from '../composants/EditeurModele'
import { Icone } from '../composants/Icone'
import { ImportFichier } from '../composants/ImportFichier'
import { NOM, SIGNATURE } from '../marque'
import type { ModeleSeance, Seance } from '../modele/types'
import { dashDuJour } from '../seance/dash'
import { seancesDuJour } from '../seance/duJour'

interface Props {
  base: BaseCran
  terminee: SeanceTerminee | null
  /** Séance commencée, laissée de côté. */
  enPause: Seance | null
  onReprendre: () => void
  /** Une séance commence ou reprend : l'annonce de la précédente n'a plus lieu d'être. */
  onDepart: () => void
}

/**
 * Vrai sur iPhone dans Safari, avant l'installation. Safari et l'app installée ont chacun leurs données :
 * une séance notée ici n'apparaîtrait pas dans l'app.
 */
const aInstaller = () =>
  /iPhone|iPad/.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches

/** Écran d'ouverture quand aucune séance n'est en cours. */
export function Accueil({ base, terminee, enPause, onReprendre, onDepart }: Props) {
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
  const finie = seances.find((s) => s.id === terminee?.id)
  const avecSerieEnPlus = [...modeles, ...(derniere ? [derniere] : [])].some((s) =>
    s.exercices.some((e) => e.serieEnPlus),
  )
  const creer = async () => setEdition(await creerModele(base))
  const prevues = seancesDuJour(modeles, dateDuJour())
  const dash = dashDuJour({
    seances,
    modeles,
    aujourdhui: dateDuJour(),
    vientDeFinir: finie !== undefined,
    muet: nombreExercices === 0 || enPause !== null || (terminee !== null && !finie),
  })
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
        <div>
          <h1>{NOM}</h1>
          <p className="discret" lang="en">
            {SIGNATURE}
          </p>
        </div>
        {terminee?.nombre === 0 && (
          <p className="carte" role="status">
            Séance vide, non enregistrée.
          </p>
        )}
        {terminee?.abandon && (
          <div className="carte rangee" role="status">
            <span>Séance abandonnée.</span>
            <button
              onClick={async () => {
                await retablirSeance(base, terminee.abandon!)
                onDepart()
              }}
            >
              Annuler
            </button>
          </div>
        )}
        {terminee && finie && (
          <div className="carte rangee" role="status">
            <span>Séance enregistrée.</span>
            <button
              onClick={async () => {
                await base.seances.update(finie.id, { terminee: false })
                onDepart()
              }}
            >
              Reprendre
            </button>
          </div>
        )}
        {enPause && <p className="discret">Séance en pause : {enPause.nom}.</p>}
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
            <h2>Installe d'abord {NOM}</h2>
            <p>Touche Partager, puis « Sur l'écran d'accueil », et ouvre l'app depuis son icône.</p>
            <p className="discret">Ce que tu notes ici, dans Safari, n'apparaîtra pas dans l'app installée.</p>
          </div>
        )}
        {nombreExercices === 0 && (
          <p className="discret">
            Voici Dash, le lièvre qui a perdu contre la tortue. Cette fois, il s'entraîne. Commence par importer ton
            programme, un fichier .json qui contient tes exercices et tes séances. Tu peux aussi créer ta première séance
            ici.
          </p>
        )}
        <Dash {...dash} />
      </div>

      <div className="bas pile">
        {enPause ? (
          <button className="principal" onClick={onReprendre}>
            Reprendre la séance
          </button>
        ) : nombreExercices === 0 ? (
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
                  <button onClick={creer}>Créer une séance</button>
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
            {proposees.length > 1 && <h2>{proposees === prevues ? "Aujourd'hui" : 'Choisis ta séance'}</h2>}
            {proposees.map((m) => (
              <div key={m.id} className="rangee choix-seance">
                <button
                  className={proposees.length === 1 ? 'principal etendu' : 'modele etendu'}
                  onClick={() => demarrer({ ...m, modeleId: m.id })}
                >
                  {proposees.length === 1 ? (
                    <>
                      <span className="precision">Commencer</span> {m.nom}
                    </>
                  ) : (
                    <>
                      {m.nom}
                      <Icone nom="suivant" />
                    </>
                  )}
                </button>
                <button aria-label={`Modifier ${m.nom}`} onClick={() => setEdition(m)}>
                  <Icone nom="modifier" />
                </button>
              </div>
            ))}
            {modeles.length === 0 && !autresChoix && (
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
