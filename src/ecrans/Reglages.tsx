import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { creerModele } from '../base/programme'
import { exporter } from '../base/sauvegarde'
import { dateDuJour } from '../calculs/dates'
import { ChoixExercice } from '../composants/ChoixExercice'
import { EditeurModele } from '../composants/EditeurModele'
import { FormulaireExercice } from '../composants/FormulaireExercice'
import { ImportFichier } from '../composants/ImportFichier'
import type { Exercice, ModeleSeance } from '../modele/types'

/** Sur téléphone, ouvre la feuille de partage (Fichiers, Mail...). Sur PC, télécharge le fichier. */
async function remettreFichier(nom: string, contenu: string) {
  const fichier = new File([contenu], nom, { type: 'application/json' })
  const tactile = window.matchMedia('(pointer: coarse)').matches
  if (tactile && navigator.canShare?.({ files: [fichier] })) {
    await navigator.share({ files: [fichier] })
    return
  }
  const url = URL.createObjectURL(fichier)
  const lien = document.createElement('a')
  lien.href = url
  lien.download = nom
  lien.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

type Feuille = 'seances' | 'exercices' | { modele: ModeleSeance } | { exercice: Exercice }

export function Reglages({ base }: { base: BaseCran }) {
  const [feuille, setFeuille] = useState<Feuille | null>(null)
  const [message, setMessage] = useState('')
  const programme = useLiveQuery(async () => {
    const [modeles, exercices] = await Promise.all([base.modeles.orderBy('nom').toArray(), base.exercices.toArray()])
    return { modeles, exercices }
  }, [base])
  const infos = useLiveQuery(async () => {
    const [seances, series] = await Promise.all([base.seances.count(), base.series.count()])
    return { seances, series }
  }, [base])
  const horsLigne = useLiveQuery(
    async () => Boolean((await navigator.serviceWorker?.getRegistration())?.active),
    [],
  )
  const protege = useLiveQuery(async () => (await navigator.storage?.persisted?.()) ?? false, [])

  async function sauvegarder() {
    try {
      await remettreFichier(`cran-sauvegarde-${dateDuJour()}.json`, await exporter(base))
      setMessage('Fichier de sauvegarde prêt.')
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return // partage refermé par l'utilisateur
      console.error(e)
      setMessage("La sauvegarde n'a pas pu être créée.")
    }
  }

  if (feuille && programme) {
    if (feuille === 'seances') {
      return (
        <section className="feuille" role="dialog" aria-label="Mes séances">
          <header>
            <h2>Mes séances</h2>
            <button onClick={() => setFeuille(null)}>Fermer</button>
          </header>
          <div className="defile pile serree">
            {programme.modeles.map((modele) => (
              <button key={modele.id} className="ligne" onClick={() => setFeuille({ modele })}>
                <span>{modele.nom}</span>
                <span className="discret">
                  {modele.exercices.length} exercice{modele.exercices.length > 1 ? 's' : ''}
                </span>
              </button>
            ))}
            {programme.modeles.length === 0 && <p className="discret">Aucune séance pour l'instant.</p>}
          </div>
          <div className="bas pile">
            <button className="principal" onClick={async () => setFeuille({ modele: await creerModele(base) })}>
              Créer une séance
            </button>
          </div>
        </section>
      )
    }
    if (feuille === 'exercices') {
      return (
        <ChoixExercice
          base={base}
          titre="Mes exercices"
          exercices={programme.exercices}
          onChoix={(exercice) => setFeuille({ exercice })}
          onCree={() => {}}
          onFermer={() => setFeuille(null)}
        />
      )
    }
    if ('modele' in feuille) {
      return <EditeurModele base={base} modele={feuille.modele} onFermer={() => setFeuille('seances')} />
    }
    return (
      <FormulaireExercice
        base={base}
        exercice={feuille.exercice}
        onEnregistre={() => setFeuille('exercices')}
        onFermer={() => setFeuille('exercices')}
      />
    )
  }

  return (
    <main className="ecran">
      <div className="defile pile">
        <h1>Réglages</h1>
        <section className="pile">
          <h2>Mon programme</h2>
          <button className="ligne" onClick={() => setFeuille('seances')}>
            <span>Mes séances</span>
            <span className="discret">{programme?.modeles.length}</span>
          </button>
          <button className="ligne" onClick={() => setFeuille('exercices')}>
            <span>Mes exercices</span>
            <span className="discret">{programme?.exercices.length}</span>
          </button>
        </section>
        <section className="pile">
          <h2>Sauvegarde</h2>
          <p className="discret">
            Tes données sont uniquement sur cet appareil
            {infos ? ` : ${infos.seances} séance${infos.seances > 1 ? 's' : ''}, ${infos.series} série${infos.series > 1 ? 's' : ''}` : ''}.
            Exporte-les de temps en temps pour ne pas les perdre.
          </p>
          <button className="principal" onClick={sauvegarder}>
            Exporter mes données
          </button>
          <p aria-live="polite" className="discret">
            {message}
          </p>
          <ImportFichier base={base} libelle="Importer un fichier" />
        </section>
        <section className="pile">
          <h2>Sur cet appareil</h2>
          <p className="discret">
            {horsLigne
              ? 'Prêt à fonctionner sans réseau.'
              : "Pas encore prêt à fonctionner sans réseau : ouvre l'app une fois avec du réseau."}
          </p>
          <p className="discret">
            {protege
              ? 'Stockage protégé : le navigateur ne supprimera pas tes données pour faire de la place.'
              : "Stockage non protégé pour l'instant : le navigateur pourrait supprimer tes données s'il manque de place."}
          </p>
        </section>
      </div>
    </main>
  )
}
