import { formaterJour, formaterJourCourt } from '../calculs/format'
import type { JourDeSemaine } from '../seance/duJour'
import { Icone } from './Icone'

/** La semaine en cours : plein = séance faite, pointillé = prévue, cercle = aujourd'hui. */
export function Semaine({ jours }: { jours: JourDeSemaine[] }) {
  const noms = (etat: JourDeSemaine['etat']) =>
    jours
      .filter((j) => j.etat === etat)
      .map((j) => formaterJour(j.date))
      .join(', ') || 'aucune'
  return (
    <div
      className="carte semaine"
      role="img"
      aria-label={`Ma semaine. Séances faites : ${noms('fait')}. Séances prévues : ${noms('prevu')}.`}
    >
      {jours.map(({ date, etat, aujourdhui }) => (
        <span key={date} className={[etat, aujourdhui && 'ici'].filter(Boolean).join(' ')}>
          {formaterJourCourt(date)}
          <i>{etat === 'fait' ? <Icone nom="fait" taille={20} /> : Number(date.slice(8))}</i>
        </span>
      ))}
    </div>
  )
}
