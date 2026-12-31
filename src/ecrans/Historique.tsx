import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { jamaisRemplie } from '../base/programme'
import { creerSeancePassee, retablirSeance, type CopieSeance } from '../base/seances'
import { formaterJourCourt, formaterMois, resumerSeries } from '../calculs/format'
import { parExercice, parMois, type SeancePassee } from '../calculs/historique'
import { useDefilement } from '../composants/defilement'
import { Dash } from '../composants/Dash'
import { Filtres } from '../composants/Filtres'
import { Icone } from '../composants/Icone'
import { SeanceOubliee } from '../composants/SeanceOubliee'
import { NOMS_FAMILLES, avecMajuscule, dansFamille, type Famille } from '../modele/groupes'
import type { Exercice } from '../modele/types'
import { FicheSeance } from './FicheSeance'

/** Toutes les séances passées, de la plus récente à la plus ancienne. */
export function Historique({ base }: { base: BaseCran }) {
  const [choisie, setChoisie] = useState<{ id: string; aRemplir?: boolean } | null>(null)
  const [oubliee, setOubliee] = useState(false)
  /** Séance restée sans série, retirée à la fermeture. */
  const [retiree, setRetiree] = useState<CopieSeance | null>(null)
  /** « seance:Lundi dos » ou « exercice:identifiant ». */
  const [filtre, setFiltre] = useState('')
  const [famille, setFamille] = useState<Famille | null>(null)
  const { attributs, remonter } = useDefilement()
  const donnees = useLiveQuery(
    () =>
      base.transaction('r', base.exercices, base.seances, base.series, base.modeles, async () => {
        const [exercices, seances, series, modeles] = await Promise.all([
          base.exercices.orderBy('nom').toArray(),
          base.seances.toArray(),
          base.series.toArray(),
          base.modeles.orderBy('nom').toArray(),
        ])
        return { exercices, seances, series, modeles: modeles.filter((m) => !jamaisRemplie(m)) }
      }),
    [base],
  )
  if (!donnees) return <main className="ecran" />

  const { exercices, seances, series, modeles } = donnees
  const seance = seances.find((s) => s.id === choisie?.id)
  if (seance) {
    return (
      <FicheSeance
        key={seance.id}
        base={base}
        seance={seance}
        exercices={exercices}
        seances={seances}
        series={series}
        aRemplir={choisie?.aRemplir}
        onFermer={(vide) => {
          setChoisie(null)
          setRetiree(vide ?? null)
        }}
      />
    )
  }
  if (oubliee) {
    return (
      <SeanceOubliee
        modeles={modeles}
        seances={seances}
        onChoix={async (date, depart) => {
          setChoisie({ id: await creerSeancePassee(base, date, depart), aRemplir: true })
          setOubliee(false)
        }}
        onFermer={() => setOubliee(false)}
      />
    )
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
      <div className="rangee">
        <h1>Historique</h1>
        <button
          className="avec-icone"
          onClick={() => {
            setRetiree(null)
            setOubliee(true)
          }}
        >
          <Icone nom="plus" taille={20} /> Séance oubliée
        </button>
      </div>
      {retiree && (
        <div className="carte rangee" role="status">
          <span>Séance sans série, non gardée.</span>
          <button
            onClick={async () => {
              await retablirSeance(base, retiree)
              setRetiree(null)
            }}
          >
            Annuler
          </button>
        </div>
      )}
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
            <h2 className="sous-titre mois">{avecMajuscule(formaterMois(date))}</h2>
            {duMois.map((passee) => (
              <LigneSeance
                key={passee.seance.id}
                passee={passee}
                exercices={exercices}
                filtre={exercice}
                onChoix={(id) => {
                  setRetiree(null)
                  setChoisie({ id })
                }}
              />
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
  exercices: Exercice[]
  /** Exercice choisi : la ligne montre alors ce qui a été fait ce jour-là. */
  filtre?: Exercice
  onChoix: (id: string) => void
}

function LigneSeance({ passee: { seance, series }, exercices, filtre, onChoix }: PropsLigne) {
  const travail = series.filter((s) => !s.echauffement)
  const noms = parExercice(series).flatMap((g) => exercices.find((e) => e.id === g.exerciceId)?.nom ?? [])
  return (
    <button className="ligne" onClick={() => onChoix(seance.id)}>
      <span className="jour">
        <span className="discret petit">{formaterJourCourt(seance.date)}</span>{' '}
        <strong>{Number(seance.date.slice(8))}</strong>
      </span>{' '}
      <span className="etendu">
        <span className="nom">
          {filtre ? (travail.length ? resumerSeries(filtre, travail) : 'Échauffement seulement') : seance.nom}
        </span>{' '}
        <span className="discret petit">{filtre ? seance.nom : noms.join(', ') || 'Aucune série'}</span>
      </span>
    </button>
  )
}
