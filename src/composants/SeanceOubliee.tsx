import { useRef, useState } from 'react'
import type { Depart } from '../base/seances'
import { avancerDeJours, dateDuJour } from '../calculs/dates'
import type { DateJour, ModeleSeance, Seance } from '../modele/types'
import { seancesDuJour } from '../seance/duJour'
import { ChampDate } from './ChampDate'
import { Icone } from './Icone'

interface Props {
  modeles: ModeleSeance[]
  seances: Seance[]
  onChoix: (date: DateJour, depart: Depart) => void
  onFermer: () => void
}

/** Noter après coup une séance faite sans l'app : le jour, puis laquelle. */
export function SeanceOubliee({ modeles, seances, onChoix, onFermer }: Props) {
  // Le plus souvent, on s'en aperçoit le lendemain.
  const [date, setDate] = useState(() => avancerDeJours(dateDuJour(), -1))
  const choisie = useRef(false)
  /** Un rebond du doigt ne crée pas deux séances. */
  const choisir = (depart: Depart) => {
    if (choisie.current) return
    choisie.current = true
    onChoix(date, depart)
  }
  const prevues = seancesDuJour(modeles, date)
  const deja = seances.filter((s) => s.date === date)
  return (
    <section className="feuille" role="dialog" aria-label="Séance oubliée">
      <header>
        <h2>Séance oubliée</h2>
        <button onClick={onFermer}>Fermer</button>
      </header>
      <div className="defile pile">
        <ChampDate enLettres valeur={date} onChange={setDate} />
        {deja.length > 0 && (
          <p className="discret">Déjà notée ce jour-là : {deja.map((s) => s.nom).join(', ')}.</p>
        )}
        <h3>Quelle séance as-tu faite ?</h3>
        {/* Celle de ce jour de la semaine d'abord. */}
        {[...prevues, ...modeles.filter((m) => !prevues.includes(m))].map((m) => (
          <button key={m.id} className="modele" onClick={() => choisir({ ...m, modeleId: m.id })}>
            {m.nom}
            <Icone nom="suivant" />
          </button>
        ))}
        <button onClick={() => choisir({ nom: 'Séance libre', exercices: [] })}>Une autre séance</button>
      </div>
    </section>
  )
}
