import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { formaterJour, formaterMois, resumerSeries } from '../calculs/format'
import { dureeEnMinutes, formaterDuree } from '../calculs/heures'
import { parExercice, parMois, type SeancePassee } from '../calculs/historique'
import { useDefilement } from '../composants/defilement'
import { Dash } from '../composants/Dash'
import { Filtres } from '../composants/Filtres'
import { NOMS_FAMILLES, avecMajuscule, dansFamille, type Famille } from '../modele/groupes'
import type { Exercice } from '../modele/types'
import { FicheSeance } from './FicheSeance'

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`

/** Toutes les séances passées, de la plus récente à la plus ancienne. */
export function Historique({ base }: { base: BaseCran }) {
  const [choisie, setChoisie] = useState<string | null>(null)
  /** « seance:Lundi dos » ou « exercice:identifiant ». */
  const [filtre, setFiltre] = useState('')
  const [famille, setFamille] = useState<Famille | null>(null)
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
  const exercicesFaits = exercices.filter((e) => faits.has(e.id)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  const noms = [...new Set(seances.filter((s) => s.terminee).map((s) => s.nom))].sort((a, b) => a.localeCompare(b, 'fr'))
  const familles = NOMS_FAMILLES.filter((f) => exercicesFaits.some((e) => dansFamille(e, f)))
  // Si ce qui était choisi n'existe plus (série supprimée, séance renommée), le filtre n'a plus de sens.
  const exercice = exercicesFaits.find((e) => `exercice:${e.id}` === filtre)
  const nom = noms.find((n) => `seance:${n}` === filtre)
  const muscle = familles.find((f) => f === famille) ?? null
  const gardes = new Set((exercice ? [exercice] : exercicesFaits).filter((e) => !muscle || dansFamille(e, muscle)).map((e) => e.id))
  const mois = parMois(
    nom === undefined ? seances : seances.filter((s) => s.nom === nom),
    series,
    exercice || muscle ? (s) => gardes.has(s.exerciceId) : undefined,
  )

  return (
    <main className="ecran">
      <h1>Historique</h1>
      {faits.size > 1 && (
        <select
          className="champ"
          aria-label="Filtrer les séances"
          value={exercice || nom !== undefined ? filtre : ''}
          onChange={(e) => {
            setFiltre(e.target.value)
            setFamille(null)
            remonter()
          }}
        >
          <option value="">Toutes les séances</option>
          {noms.length > 1 && (
            <optgroup label="Séances">
              {noms.map((n) => (
                <option key={n} value={`seance:${n}`}>
                  {n}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Exercices">
            {exercicesFaits.map((e) => (
              <option key={e.id} value={`exercice:${e.id}`}>
                {e.nom}
              </option>
            ))}
          </optgroup>
        </select>
      )}
      {familles.length > 1 && !exercice && (
        <Filtres
          nom="Filtrer par muscle"
          choix={familles.map((f) => ({ valeur: f, nom: avecMajuscule(f) }))}
          actif={muscle}
          onChange={(f) => {
            setFamille(f)
            remonter()
          }}
        />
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
        {mois.length === 0 && seances.some((s) => s.terminee) && (
          <p className="discret">Aucune séance avec ces filtres.</p>
        )}
        {mois.length === 0 && !seances.some((s) => s.terminee) && (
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
