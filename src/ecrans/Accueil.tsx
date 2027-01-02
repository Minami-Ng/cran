import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { SeanceTerminee } from '../App'
import type { BaseCran } from '../base/base'
import { sauvegarder } from '../base/partage'
import { creerModele, jamaisRemplie } from '../base/programme'
import { derniereSauvegarde, sauvegardeConseillee } from '../base/rappel'
import { demarrerSeance, retablirSeance, type Depart } from '../base/seances'
import { dateDuJour, parDate } from '../calculs/dates'
import { formaterDate, formaterDateCourante } from '../calculs/format'
import { bilanDesMuscles } from '../calculs/muscles'
import { AutreSeance } from '../composants/AutreSeance'
import { Dash } from '../composants/Dash'
import { EditeurModele } from '../composants/EditeurModele'
import { Icone } from '../composants/Icone'
import { ImportFichier } from '../composants/ImportFichier'
import { MesJours } from '../composants/MesJours'
import { MesMuscles, nommerMuscles } from '../composants/MesMuscles'
import { Semaine } from '../composants/Semaine'
import { NOM, SIGNATURE } from '../marque'
import { avecMajuscule } from '../modele/groupes'
import type { ModeleSeance, Seance } from '../modele/types'
import { dashDuJour } from '../seance/dash'
import {
  seancesAuChoix,
  semaineEnCours,
  semaineOrganisee,
  texteProchaine,
  type SeanceAuChoix,
} from '../seance/duJour'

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

const compter = (nombre: number, mot: string) => `${nombre} ${mot}${nombre > 1 ? 's' : ''}`

/** Écran d'ouverture quand aucune séance n'est en cours : où j'en suis cette semaine, et quoi faire maintenant. */
export function Accueil({ base, terminee, enPause, onReprendre, onDepart }: Props) {
  const [creation, setCreation] = useState<ModeleSeance | null>(null)
  const [feuille, setFeuille] = useState<'autre' | 'jours' | 'muscles' | null>(null)
  /** Une fois la séance du jour faite, les autres sont repliées. */
  const [depliee, setDepliee] = useState(false)
  const [sauvegarde, setSauvegarde] = useState(derniereSauvegarde)
  const [echec, setEchec] = useState(false)
  const donnees = useLiveQuery(async () => {
    const [modeles, seances, exercices, series] = await Promise.all([
      base.modeles.orderBy('nom').toArray(),
      base.seances.orderBy('date').toArray(),
      base.exercices.toArray(),
      base.series.toArray(),
    ])
    const derniere = seances
      .filter((s) => s.exercices.length > 0)
      .sort(parDate)
      .at(-1)
    return {
      modeles: modeles.filter((m) => !jamaisRemplie(m)),
      seances,
      derniere,
      exercices,
      seriesEnPause: enPause ? series.filter((s) => s.seanceId === enPause.id).length : 0,
      muscles: bilanDesMuscles({ exercices, seances, series }, dateDuJour()),
    }
  }, [base, enPause?.id])
  if (!donnees) return <main className="ecran" />

  const { modeles, seances, derniere, exercices, seriesEnPause, muscles } = donnees
  const aujourdhui = dateDuJour()
  // Une séance qu'on vient de terminer a pu être supprimée depuis l'historique.
  const finie = seances.find((s) => s.id === terminee?.id)
  const appVide = exercices.length === 0 && modeles.length === 0

  async function demarrer(depart: Depart) {
    // Demande au navigateur de ne pas effacer les données pour gagner de la place.
    void navigator.storage?.persist?.()
    await demarrerSeance(base, depart)
    onDepart()
  }
  const creer = async () => {
    setFeuille(null)
    setCreation(await creerModele(base))
  }

  if (creation) {
    return (
      <EditeurModele
        base={base}
        modele={creation}
        onFermer={() => {
          // La nouvelle séance doit se voir, même si la séance du jour est déjà faite.
          setDepliee(true)
          setCreation(null)
        }}
      />
    )
  }
  if (feuille === 'jours') return <MesJours base={base} onFermer={() => setFeuille(null)} />
  if (feuille === 'muscles') {
    return (
      <MesMuscles
        base={base}
        bilan={muscles}
        modeles={modeles}
        exercices={exercices}
        aujourdhui={aujourdhui}
        onFermer={() => setFeuille(null)}
      />
    )
  }
  if (feuille === 'autre') {
    return <AutreSeance derniere={derniere} onDepart={demarrer} onCreer={creer} onFermer={() => setFeuille(null)} />
  }

  const dash = dashDuJour({
    seances,
    modeles,
    aujourdhui,
    vientDeFinir: finie !== undefined,
    muet: appVide || enPause !== null || (terminee !== null && !finie),
  })
  const faite = seances.some((s) => s.terminee && s.date === aujourdhui)
  const organisee = semaineOrganisee(modeles)
  const choix = seancesAuChoix(modeles, seances, aujourdhui, faite)
  const premiere = choix[0]
  // Prévue aujourd'hui, ou seule de son espèce : elle a droit au gros bouton.
  const proposee = !faite && premiere && (premiere.dans === 0 || (choix.length === 1 && !organisee)) ? premiere : null
  const prochaine = !proposee && premiere && premiere.dans !== null ? premiere : null
  const autres = choix.filter((c) => c !== proposee && c !== prochaine)
  const ouvrir = (c: SeanceAuChoix) => demarrer({ ...c.modele, modeleId: c.modele.id })
  const boutonAutre = (
    <button className="avec-icone" onClick={() => setFeuille('autre')}>
      <Icone nom="plus" taille={20} /> Autre séance
    </button>
  )

  return (
    <main className="ecran">
      {appVide ? (
        <div>
          <h1>{NOM}</h1>
          <p className="discret" lang="en">
            {SIGNATURE}
          </p>
        </div>
      ) : (
        <>
          <header className="tete">
            <div>
              <h1>{avecMajuscule(formaterDateCourante(aujourdhui, aujourdhui))}</h1>
              {dash.phrase && <p className="discret">{dash.phrase}</p>}
            </div>
            <Dash scene={dash.scene} />
          </header>
          <Semaine jours={semaineEnCours(modeles, seances, aujourdhui)} />
        </>
      )}
      <div className="defile pile">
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
            <span>
              <strong>Séance enregistrée</strong>{' '}
              <span className="discret petit ligne-seule">
                {finie.nom} : {compter(terminee.nombre, 'série')}
              </span>
            </span>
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
        {sauvegardeConseillee(seances, sauvegarde) && (
          <div className="carte rangee">
            <span>
              {echec
                ? "La sauvegarde n'a pas pu être créée."
                : sauvegarde
                  ? `Dernière sauvegarde : le ${formaterDate(dateDuJour(new Date(sauvegarde)), aujourdhui)}.`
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
        {appVide && (
          <>
            <p className="discret">
              Voici Dash, le lièvre qui a perdu contre la tortue. Cette fois, il s'entraîne. Toi aussi : crée ta première
              séance, avec un nom et tes exercices. Si tu as déjà un fichier de programme, importe-le.
            </p>
            <Dash {...dash} />
          </>
        )}
        {!enPause && !appVide && (
          <>
            {muscles.oublies.length > 0 && (
              <button className="ligne seance oublis" onClick={() => setFeuille('muscles')}>
                <span className="etendu">
                  <span className="nom">{nommerMuscles(muscles.oublies)}</span>{' '}
                  <span className="discret petit">Pas travaillé{muscles.oublies.length > 1 && 's'} directement depuis plus de 7 jours</span>
                </span>
                <Icone nom="suivant" taille={20} />
              </button>
            )}
            {choix.length > 1 && !organisee && (
              <button className="ligne seance" onClick={() => setFeuille('jours')}>
                <span className="etendu">
                  <span className="nom">Choisir mes jours</span>{' '}
                  <span className="discret petit">Pour que l'app te propose la bonne séance</span>
                </span>
                <Icone nom="suivant" taille={20} />
              </button>
            )}
            {prochaine && (
              <section className="pile serree">
                <h2 className="rubrique">Prochaine séance</h2>
                <LigneSeance
                  choix={prochaine}
                  detail={`${texteProchaine(prochaine.dans!, aujourdhui)} · ${compter(prochaine.modele.exercices.length, 'exercice')}`}
                  onChoix={ouvrir}
                />
              </section>
            )}
            {(!faite || depliee) && (
              <section className="pile serree">
                {autres.length > 0 && (
                  <h2 className="rubrique">{proposee || prochaine ? 'Mes autres séances' : 'Choisis ta séance'}</h2>
                )}
                {autres.map((c) => (
                  <LigneSeance key={c.modele.id} choix={c} detail={c.detail} onChoix={ouvrir} />
                ))}
                {boutonAutre}
              </section>
            )}
          </>
        )}
      </div>

      {(enPause || modeles.length === 0 || proposee || faite) && (
        <div className="bas pile">
          {enPause ? (
            <button className="principal" onClick={onReprendre}>
              <span className="precision">En pause · {compter(seriesEnPause, 'série')}</span> Reprendre {enPause.nom}
            </button>
          ) : modeles.length === 0 ? (
            <>
              {appVide && (
                <ImportFichier
                  base={base}
                  libelle="Importer mon programme"
                  onImporte={() => setSauvegarde(derniereSauvegarde())}
                />
              )}
              <button className="principal" onClick={creer}>
                Créer une séance
              </button>
            </>
          ) : proposee ? (
            <button className="principal" onClick={() => ouvrir(proposee)}>
              <span className="precision">
                {proposee.dans === 0 ? "Prévue aujourd'hui" : proposee.detail} ·{' '}
                {compter(proposee.modele.exercices.length, 'exercice')}
              </span>{' '}
              Commencer {proposee.modele.nom}
            </button>
          ) : (
            <button aria-expanded={depliee} onClick={() => setDepliee(!depliee)}>
              {depliee ? 'Masquer les autres séances' : 'Faire une autre séance'}
            </button>
          )}
        </div>
      )}
    </main>
  )
}

function LigneSeance(props: { choix: SeanceAuChoix; detail: string; onChoix: (choix: SeanceAuChoix) => void }) {
  return (
    <button className="ligne seance" onClick={() => props.onChoix(props.choix)}>
      <span className="etendu">
        <span className="nom">{props.choix.modele.nom}</span>{' '}
        <span className="discret petit">{props.detail}</span>
      </span>
      <Icone nom="suivant" taille={20} />
    </button>
  )
}
