import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { enregistrerModele, jamaisRemplie } from '../base/programme'
import { avecMajuscule } from '../modele/groupes'
import { JOURS, type Jour } from '../modele/types'
import { jourDe } from '../seance/duJour'

/** Sept boutons sur une ligne. Toucher le jour choisi l'enlève. */
export function ChoixJour(props: { nom: string; jour: Jour | undefined; onChange: (jour: Jour | null) => void }) {
  return (
    <div className="jours" role="group" aria-label={props.nom}>
      {JOURS.map((jour) => (
        <button
          key={jour}
          aria-label={avecMajuscule(jour)}
          aria-pressed={props.jour === jour}
          onClick={() => props.onChange(props.jour === jour ? null : jour)}
        >
          {jour.slice(0, 3)}
        </button>
      ))}
    </div>
  )
}

/** Choisir d'un coup le jour de chaque séance du programme. Chaque choix est enregistré tout de suite. */
export function MesJours({ base, onFermer }: { base: BaseCran; onFermer: () => void }) {
  const [echec, setEchec] = useState(false)
  const modeles = useLiveQuery(() => base.modeles.orderBy('nom').toArray(), [base])
  return (
    <section className="feuille" role="dialog" aria-label="Mes jours">
      <header>
        <h2>Mes jours</h2>
        <button onClick={onFermer}>Terminé</button>
      </header>
      <div className="defile pile">
        <p className="discret">
          Ce jour-là, l'app te propose la séance. Deux séances le même jour : celle qui attend depuis le plus longtemps.
          Laisse sans jour celles que tu ne fais pas en ce moment.
        </p>
        {echec && (
          <p className="alerte" role="alert">
            Non enregistré. Ferme l'app et réessaie.
          </p>
        )}
        {modeles
          ?.filter((m) => !jamaisRemplie(m))
          .map((m) => (
            <section key={m.id} className="pile serree">
              <h3>{m.nom}</h3>
              <ChoixJour
                nom={`Jour de ${m.nom}`}
                jour={jourDe(m)}
                onChange={(jour) =>
                  enregistrerModele(base, { ...m, jour }).catch((e) => {
                    console.error(e)
                    setEchec(true)
                  })
                }
              />
            </section>
          ))}
      </div>
    </section>
  )
}
