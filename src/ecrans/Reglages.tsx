import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { partagerCsv, sauvegarder } from '../base/partage'
import { creerModele } from '../base/programme'
import { derniereSauvegarde } from '../base/rappel'
import { dateDuJour } from '../calculs/dates'
import { formaterCharge, formaterDate } from '../calculs/format'
import { ChoixExercice } from '../composants/ChoixExercice'
import { EditeurModele } from '../composants/EditeurModele'
import { FormulaireExercice } from '../composants/FormulaireExercice'
import { ImportFichier } from '../composants/ImportFichier'
import { MesJours } from '../composants/MesJours'
import { PoidsDuCorps } from '../composants/PoidsDuCorps'
import { avecMajuscule } from '../modele/groupes'
import type { Exercice, ModeleSeance } from '../modele/types'
import { jourDe } from '../seance/duJour'

type Feuille = 'seances' | 'jours' | 'exercices' | 'poids' | { modele: ModeleSeance } | { exercice: Exercice; nouveau?: boolean }

export function Reglages({ base }: { base: BaseCran }) {
  const [feuille, setFeuille] = useState<Feuille | null>(null)
  /** Résultat du dernier export, affiché sous le bouton touché. */
  const [message, setMessage] = useState<{ de: 'sauvegarde' | 'csv'; texte: string } | null>(null)
  const programme = useLiveQuery(async () => {
    const [modeles, exercices] = await Promise.all([base.modeles.orderBy('nom').toArray(), base.exercices.toArray()])
    return { modeles, exercices }
  }, [base])
  const infos = useLiveQuery(async () => {
    const [seances, series, pesee] = await Promise.all([
      base.seances.count(),
      base.series.count(),
      base.pesees.orderBy('date').last(),
    ])
    return { seances, series, pesee }
  }, [base])
  const horsLigne = useLiveQuery(
    async () => Boolean((await navigator.serviceWorker?.getRegistration())?.active),
    [],
  )
  const protege = useLiveQuery(async () => (await navigator.storage?.persisted?.()) ?? false, [])

  async function exporter(de: 'sauvegarde' | 'csv') {
    try {
      const fait = await (de === 'csv' ? partagerCsv(base) : sauvegarder(base))
      setMessage(fait ? { de, texte: 'Fichier prêt.' } : null)
    } catch (e) {
      console.error(e)
      setMessage({ de, texte: "Le fichier n'a pas pu être créé." })
    }
  }

  if (feuille === 'poids') return <PoidsDuCorps base={base} onFermer={() => setFeuille(null)} />
  if (feuille === 'jours') return <MesJours base={base} onFermer={() => setFeuille('seances')} />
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
                  {jourDe(modele) && `${avecMajuscule(jourDe(modele)!)} · `}
                  {modele.exercices.length} exercice{modele.exercices.length > 1 ? 's' : ''}
                </span>
              </button>
            ))}
            {programme.modeles.length === 0 && <p className="discret">Aucune séance pour l'instant.</p>}
          </div>
          <div className="bas pile">
            {programme.modeles.length > 0 && <button onClick={() => setFeuille('jours')}>Choisir mes jours</button>}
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
          titre="Exercices"
          exercices={programme.exercices}
          onChoix={(exercice) => setFeuille({ exercice })}
          onCree={() => {}}
          onApercu={(exercice) => setFeuille({ exercice, nouveau: true })}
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
        nouveau={feuille.nouveau}
        onEnregistre={() => setFeuille('exercices')}
        onFermer={() => setFeuille('exercices')}
      />
    )
  }

  const aujourdhui = dateDuJour()
  const derniere = derniereSauvegarde()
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
            <span>Exercices</span>
            <span className="discret">{programme?.exercices.length}</span>
          </button>
          <button className="ligne" onClick={() => setFeuille('poids')}>
            <span>Poids du corps</span>
            <span className="discret">
              {infos &&
                (infos.pesee
                  ? `${formaterCharge(infos.pesee.valeur)}, le ${formaterDate(infos.pesee.date, aujourdhui)}`
                  : 'à noter')}
            </span>
          </button>
        </section>
        <section className="pile">
          <h2>Sauvegarde</h2>
          <p className="discret">
            Tes données sont uniquement sur cet appareil
            {infos ? ` : ${infos.seances} séance${infos.seances > 1 ? 's' : ''}, ${infos.series} série${infos.series > 1 ? 's' : ''}` : ''}.
            {derniere
              ? ` Dernière sauvegarde : le ${formaterDate(dateDuJour(new Date(derniere)), aujourdhui)}.`
              : ' Pas encore de sauvegarde.'}
          </p>
          <button className="principal" onClick={() => exporter('sauvegarde')}>
            Sauvegarder mes données
          </button>
          <p aria-live="polite" className="discret">
            {message?.de === 'sauvegarde' && message.texte}
          </p>
          <ImportFichier base={base} libelle="Importer un fichier" />
        </section>
        {/* Rien à signaler quand tout va bien. */}
        {horsLigne === false && (
          <p className="carte">Pas encore prêt à fonctionner sans réseau : ouvre l'app une fois avec du réseau.</p>
        )}
        {protege === false && infos !== undefined && infos.seances > 0 && (
          <p className="carte">
            S'il manque de place, le téléphone pourrait effacer tes données : pense à les sauvegarder.
          </p>
        )}
        <details>
          <summary>Tableau pour Excel ou Python</summary>
          <div className="pile">
            <p className="discret">Une ligne par série, au format CSV. Il ne remplace pas la sauvegarde.</p>
            <button onClick={() => exporter('csv')}>Exporter en CSV</button>
            <p aria-live="polite" className="discret">
              {message?.de === 'csv' && message.texte}
            </p>
          </div>
        </details>
      </div>
    </main>
  )
}
