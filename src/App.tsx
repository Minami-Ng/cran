import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from './base/base'
import { Icone } from './composants/Icone'
import { lireEtatSeance, type SeanceAbandonnee } from './base/seances'
import { Accueil } from './ecrans/Accueil'
import { Historique } from './ecrans/Historique'
import { Progression } from './ecrans/Progression'
import { Reglages } from './ecrans/Reglages'
import { SeanceEnCours } from './ecrans/SeanceEnCours'

export interface SeanceTerminee {
  id: string
  nombre: number
  /** Présent si la séance a été abandonnée : permet de changer d'avis. */
  abandon?: SeanceAbandonnee
}

const ONGLETS = { seance: 'Séance', progression: 'Progression', historique: 'Historique', reglages: 'Réglages' }
type Onglet = keyof typeof ONGLETS

export function App({ base }: { base: BaseCran }) {
  const [onglet, setOnglet] = useState<Onglet>('seance')
  const [terminee, setTerminee] = useState<SeanceTerminee | null>(null)
  /** Séance laissée en pause pour revenir à l'accueil. Au prochain lancement, elle se rouvre d'elle-même. */
  const [enPause, setEnPause] = useState<string | null>(null)
  const etat = useLiveQuery(() => lireEtatSeance(base), [base])

  return (
    <div className="app">
      {onglet === 'reglages' ? (
        <Reglages base={base} />
      ) : onglet === 'progression' ? (
        <Progression base={base} onSeance={() => setOnglet('seance')} />
      ) : onglet === 'historique' ? (
        <Historique base={base} />
      ) : etat === undefined ? (
        <main className="ecran" />
      ) : etat && etat.seance.id !== enPause ? (
        <SeanceEnCours
          key={etat.seance.id}
          base={base}
          etat={etat}
          onTerminee={setTerminee}
          onPause={() => {
            setTerminee(null)
            setEnPause(etat.seance.id)
          }}
        />
      ) : (
        <Accueil
          base={base}
          terminee={terminee}
          enPause={etat?.seance ?? null}
          onReprendre={() => setEnPause(null)}
          onDepart={() => setTerminee(null)}
        />
      )}
      <nav className="onglets">
        {(Object.keys(ONGLETS) as Onglet[]).map((nom) => (
          <button key={nom} aria-current={onglet === nom ? 'page' : undefined} onClick={() => setOnglet(nom)}>
            <Icone nom={nom} />
            {ONGLETS[nom]}
          </button>
        ))}
      </nav>
    </div>
  )
}
