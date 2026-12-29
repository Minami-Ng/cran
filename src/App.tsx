import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from './base/base'
import { lireEtatSeance } from './base/seances'
import { Accueil } from './ecrans/Accueil'
import { Reglages } from './ecrans/Reglages'
import { SeanceEnCours } from './ecrans/SeanceEnCours'

export interface SeanceTerminee {
  id: string
  nombre: number
}

export function App({ base }: { base: BaseCran }) {
  const [onglet, setOnglet] = useState<'seance' | 'reglages'>('seance')
  const [terminee, setTerminee] = useState<SeanceTerminee | null>(null)
  const etat = useLiveQuery(() => lireEtatSeance(base), [base])

  return (
    <div className="app">
      {onglet === 'reglages' ? (
        <Reglages base={base} />
      ) : etat === undefined ? (
        <main className="ecran" />
      ) : etat ? (
        <SeanceEnCours key={etat.seance.id} base={base} etat={etat} onTerminee={setTerminee} />
      ) : (
        <Accueil base={base} terminee={terminee} onDepart={() => setTerminee(null)} />
      )}
      <nav className="onglets">
        <button aria-current={onglet === 'seance' ? 'page' : undefined} onClick={() => setOnglet('seance')}>
          Séance
        </button>
        <button aria-current={onglet === 'reglages' ? 'page' : undefined} onClick={() => setOnglet('reglages')}>
          Réglages
        </button>
      </nav>
    </div>
  )
}
