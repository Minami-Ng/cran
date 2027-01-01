import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { noterSauvegarde } from '../base/rappel'
import {
  ErreurFichier,
  ajouterContenu,
  lireFichier,
  remplacerTout,
  type Bilan,
  type Contenu,
} from '../base/sauvegarde'

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`

function decrire(b: Bilan): string {
  const parties = [
    b.exercices && pluriel(b.exercices, 'exercice'),
    b.modeles && `${pluriel(b.modeles, 'modèle')} de séance`,
    b.modelesMisAJour && `${b.modelesMisAJour} modèle${b.modelesMisAJour > 1 ? 's' : ''} mis à jour`,
    b.seances && pluriel(b.seances, 'séance'),
    b.series && pluriel(b.series, 'série'),
    b.pesees && pluriel(b.pesees, 'pesée'),
    b.references && (b.references > 1 ? `${b.references} anciens records` : '1 ancien record'),
  ].filter(Boolean)
  return parties.join(', ') || 'rien de nouveau'
}

const compter = (c: Contenu): Bilan => ({
  exercices: c.exercices.length,
  modeles: c.modeles.length,
  seances: c.seances.length,
  series: c.series.length,
  pesees: c.pesees.length,
  references: c.references.length,
})

interface Props {
  base: BaseCran
  libelle: string
  /** Après un premier import, qui compte comme une sauvegarde. */
  onImporte?: () => void
}

export function ImportFichier({ base, libelle, onImporte }: Props) {
  const [contenu, setContenu] = useState<Contenu | null>(null)
  const [seancesActuelles, setSeancesActuelles] = useState(0)
  const [confirmer, setConfirmer] = useState(false)
  const [message, setMessage] = useState<{ texte: string; erreur?: boolean } | null>(null)

  async function essayer(action: () => Promise<void>) {
    try {
      await action()
    } catch (e) {
      console.error(e)
      setContenu(null)
      setMessage({
        texte: e instanceof ErreurFichier ? e.message : "L'import a échoué. Tes données n'ont pas changé.",
        erreur: true,
      })
    }
  }

  const choisir = (fichier: File) =>
    essayer(async () => {
      setMessage(null)
      setConfirmer(false)
      const lu = lireFichier(await fichier.text())
      const [exercices, seances] = await Promise.all([base.exercices.count(), base.seances.count()])
      if (exercices === 0 && seances === 0) {
        setMessage({ texte: `Importé : ${decrire(await ajouterContenu(base, lu))}.` })
        noterSauvegarde() // le fichier contient tout ce qu'il y a dans l'app
        onImporte?.()
      } else {
        setSeancesActuelles(seances)
        setContenu(lu)
      }
    })

  const appliquer = (action: typeof ajouterContenu, verbe: string) =>
    essayer(async () => {
      const bilan = await action(base, contenu!)
      if (action === remplacerTout) noterSauvegarde()
      setContenu(null)
      setMessage({ texte: `${verbe} : ${decrire(bilan)}.` })
    })

  return (
    <div className="pile">
      <label className="bouton">
        {libelle}
        <input
          type="file"
          accept=".json,application/json"
          className="invisible"
          onChange={(e) => {
            const fichier = e.target.files?.[0]
            e.target.value = '' // permet de choisir deux fois le même fichier
            if (fichier) void choisir(fichier)
          }}
        />
      </label>

      {contenu && (
        <div className="carte pile">
          <p>Le fichier contient : {decrire(compter(contenu))}.</p>
          {confirmer ? (
            <>
              <p className="alerte">
                {seancesActuelles === 0
                  ? "Les exercices et modèles actuels seront effacés. C'est définitif."
                  : `${pluriel(seancesActuelles, 'séance')} sur cet appareil ${seancesActuelles > 1 ? 'seront effacées' : 'sera effacée'}. C'est définitif.`}
              </p>
              <button className="danger" onClick={() => appliquer(remplacerTout, 'Restauré')}>
                Effacer et remplacer
              </button>
            </>
          ) : (
            <>
              <button onClick={() => appliquer(ajouterContenu, 'Ajouté')}>Ajouter à mes données</button>
              <button onClick={() => setConfirmer(true)}>Tout remplacer par ce fichier</button>
            </>
          )}
          <button className="lien" onClick={() => setContenu(null)}>
            Annuler
          </button>
        </div>
      )}
      <p aria-live="polite" className={message?.erreur ? 'alerte' : 'discret'}>
        {message?.texte}
      </p>
    </div>
  )
}
