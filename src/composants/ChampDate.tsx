import { useRef, useState } from 'react'
import { dateDuJour } from '../calculs/dates'
import { formaterDateCourante } from '../calculs/format'
import { avecMajuscule } from '../modele/groupes'
import type { DateJour } from '../modele/types'
import { problemeDate } from '../modele/validation'
import { Icone } from './Icone'

interface Props {
  valeur: DateJour
  /** Affiche la date en toutes lettres, sur un bouton qui ouvre le calendrier. */
  enLettres?: boolean
  /** À la suite de la date en toutes lettres : la durée, par exemple. */
  suite?: string
  /**
   * Appelé seulement avec une date correcte, au plus tard aujourd'hui. `avant` : la date à l'ouverture du calendrier,
   * qui peut en faire essayer plusieurs.
   */
  onChange: (date: DateJour, avant: DateJour) => void
}

export function ChampDate({ valeur, enLettres, suite, onChange }: Props) {
  // Texte en cours de modification ; null quand le champ montre la valeur enregistrée.
  const [texte, setTexte] = useState<string | null>(null)
  const avant = useRef(valeur)
  const aujourdhui = dateDuJour()
  const probleme = texte === null ? null : problemeDate(texte, aujourdhui)
  const champ = (
    <input
      className={enLettres ? undefined : 'champ'}
      type="date"
      aria-label={enLettres ? 'Date' : undefined}
      max={aujourdhui}
      value={texte ?? valeur}
      onFocus={() => (avant.current = valeur)}
      onClick={(e) => {
        // Sur un téléphone, toucher le champ suffit. Avec une souris, il faudrait viser la petite icône du calendrier.
        if (enLettres && window.matchMedia?.('(pointer: fine)').matches) e.currentTarget.showPicker?.()
      }}
      onChange={(e) => {
        setTexte(e.target.value)
        if (!problemeDate(e.target.value, aujourdhui)) onChange(e.target.value, avant.current)
      }}
      onBlur={() => setTexte(null)}
    />
  )

  return (
    <label className="pile serree">
      {enLettres ? (
        <span className="bouton date">
          <Icone nom="historique" />
          <span className="etendu">
            {avecMajuscule(formaterDateCourante(valeur, aujourdhui))}
            {suite && ` · ${suite}`}
          </span>
          <span className="mot">Modifier</span>
          {champ}
        </span>
      ) : (
        <>
          <span>Date</span>
          {champ}
        </>
      )}
      {probleme && <span className="alerte petit">{probleme}</span>}
    </label>
  )
}
