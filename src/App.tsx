import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from './base/base'
import { lireEtatSeance } from './base/seances'
import { Accueil } from './ecrans/Accueil'
import { Historique } from './ecrans/Historique'
import { Progression } from './ecrans/Progression'
import { Reglages } from './ecrans/Reglages'
import { SeanceEnCours } from './ecrans/SeanceEnCours'

export interface SeanceTerminee {
  id: string
  nombre: number
}

const ONGLETS = { seance: 'Séance', progression: 'Progression', historique: 'Historique', reglages: 'Réglages' }
type Onglet = keyof typeof ONGLETS

export function App({ base }: { base: BaseCran }) {
  const [onglet, setOnglet] = useState<Onglet>('seance')
  const [terminee, setTerminee] = useState<SeanceTerminee | null>(null)
  const etat = useLiveQuery(() => lireEtatSeance(base), [base])

  return (
    <div className="app">
      {onglet === 'reglages' ? (
        <Reglages base={base} />
      ) : onglet === 'progression' ? (
        <Progression base={base} />
      ) : onglet === 'historique' ? (
        <Historique base={base} />
      ) : etat === undefined ? (
        <main className="ecran" />
      ) : etat ? (
        <SeanceEnCours key={etat.seance.id} base={base} etat={etat} onTerminee={setTerminee} />
      ) : (
        <Accueil base={base} terminee={terminee} onDepart={() => setTerminee(null)} />
      )}
      <nav className="onglets">
        {(Object.keys(ONGLETS) as Onglet[]).map((nom) => (
          <button key={nom} aria-current={onglet === nom ? 'page' : undefined} onClick={() => setOnglet(nom)}>
            {ONGLETS[nom]}
          </button>
        ))}
      </nav>
    </div>
  )
}
