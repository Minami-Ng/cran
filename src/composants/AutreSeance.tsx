import type { Depart } from '../base/seances'
import { dateDuJour } from '../calculs/dates'
import { formaterAnciennete } from '../calculs/format'
import type { Seance } from '../modele/types'
import { Icone } from './Icone'

interface Props {
  derniere: Seance | undefined
  onDepart: (depart: Depart) => void
  onCreer: () => void
  onFermer: () => void
}

/** Les départs plus rares : refaire la dernière, improviser, ou créer une séance à garder. */
export function AutreSeance({ derniere, onDepart, onCreer, onFermer }: Props) {
  const choix = [
    derniere && {
      nom: 'Refaire la dernière',
      detail: `${derniere.nom}, faite ${formaterAnciennete(derniere.date, dateDuJour())}`,
      faire: () => onDepart(derniere),
    },
    {
      nom: 'Séance libre',
      detail: 'Tu ajoutes les exercices au fur et à mesure',
      faire: () => onDepart({ nom: 'Séance libre', exercices: [] }),
    },
    { nom: 'Créer une séance', detail: 'Un nom et des exercices, à refaire quand tu veux', faire: onCreer },
  ].filter((c) => c !== undefined)
  return (
    <section className="feuille" role="dialog" aria-label="Autre séance">
      <header>
        <h2>Autre séance</h2>
        <button onClick={onFermer}>Fermer</button>
      </header>
      <div className="defile pile serree">
        {choix.map(({ nom, detail, faire }) => (
          <button key={nom} className="ligne seance" onClick={faire}>
            <span className="etendu">
              <span className="nom">{nom}</span>{' '}
              <span className="discret petit">{detail}</span>
            </span>
            <Icone nom="suivant" taille={20} />
          </button>
        ))}
      </div>
    </section>
  )
}
