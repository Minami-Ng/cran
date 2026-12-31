import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { formaterJour, formaterMois, resumerSeries } from '../calculs/format'
import { dureeEnMinutes, formaterDuree } from '../calculs/heures'
import { parExercice, parMois, type SeancePassee } from '../calculs/historique'
import { useDefilement } from '../composants/defilement'
import { Dash } from '../composants/Dash'
import { avecMajuscule } from '../modele/groupes'
import type { Exercice } from '../modele/types'
import { FicheSeance } from './FicheSeance'

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`

/** Toutes les séances passées, de la plus récente à la plus ancienne. */
export function Historique({ base }: { base: BaseCran }) {
  const [choisie, setChoisie] = useState<string | null>(null)
  const [filtre, setFiltre] = useState<string | null>(null)
  const { attributs, remonter } = useDefilement()
  const donnees = useLiveQuery(
    () =>
      base.transaction('r', base.exercices, base.seances, base.series, async () => {
        const [exercices, seances, series] = await Promise.all([
          base.exercices.orderBy('nom').toArray(),
          base.seances.toArray(),
          base.series.toArray(),
        ])
        return { exercices, seances, series }
      }),
    [base],
  )
  if (!donnees) return <main className="ecran" />

  const { exercices, seances, series } = donnees
  const seance = seances.find((s) => s.id === choisie)
  if (seance) {
    return <FicheSeance key={seance.id} base={base} seance={seance} {...donnees} onFermer={() => setChoisie(null)} />
  }

  const terminees = new Set(seances.filter((s) => s.terminee).map((s) => s.id))
  const faits = new Set(series.filter((s) => terminees.has(s.seanceId)).map((s) => s.exerciceId))
  // Si la dernière série de l'exercice choisi vient d'être supprimée, le filtre n'a plus de sens.
  const exercice = exercices.find((e) => e.id === filtre && faits.has(e.id))
  const mois = parMois(seances, series, exercice?.id)

  return (
    <main className="ecran">
      <h1>Historique</h1>
      {faits.size > 1 && (
        <select
          className="champ"
          aria-label="Filtrer par exercice"
          value={exercice?.id ?? ''}
          onChange={(e) => {
            setFiltre(e.target.value || null)
            remonter()
          }}
        >
          <option value="">Tous les exercices</option>
          {exercices
            .filter((e) => faits.has(e.id))
            .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
            .map((e) => (
              <option key={e.id} value={e.id}>
                {e.nom}
              </option>
            ))}
        </select>
      )}
      <div className="defile pile serree" {...attributs}>
        {mois.map(({ cle, date, seances: duMois }) => (
          <section key={cle} className="pile serree">
            <h2 className="sous-titre">{avecMajuscule(formaterMois(date))}</h2>
            {duMois.map((passee) => (
              <LigneSeance key={passee.seance.id} passee={passee} filtre={exercice} onChoix={setChoisie} />
            ))}
          </section>
        ))}
        {mois.length === 0 && (
          <>
            <p className="discret">Tes séances terminées apparaîtront ici.</p>
            <Dash scene="echauffement" />
          </>
        )}
      </div>
    </main>
  )
}

interface PropsLigne {
  passee: SeancePassee
  /** Exercice choisi : la ligne montre alors ce qui a été fait ce jour-là. */
  filtre?: Exercice
  onChoix: (id: string) => void
}

function LigneSeance({ passee: { seance, series }, filtre, onChoix }: PropsLigne) {
  const travail = series.filter((s) => !s.echauffement)
  const duree = dureeEnMinutes(seance)
  const contenu = series.length
    ? `${pluriel(parExercice(series).length, 'exercice')}, ${pluriel(series.length, 'série')}`
    : 'aucune série'
  return (
    <button className="ligne" onClick={() => onChoix(seance.id)}>
      <span className="etendu">
        <span className="nom">
          {filtre ? (travail.length ? resumerSeries(filtre, travail) : 'Échauffement seulement') : seance.nom}
        </span>
        <span className="discret petit">
          {avecMajuscule(formaterJour(seance.date))} · {filtre ? seance.nom : contenu}
          {!filtre && duree !== null && ` · ${formaterDuree(duree)}`}
        </span>
      </span>
    </button>
  )
}
