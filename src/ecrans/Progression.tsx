import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { dateDuJour, parDate } from '../calculs/dates'
import { formaterDate, resumerSeries } from '../calculs/format'
import { nomIndicateur, texteEcart, texteReference } from '../calculs/libelles'
import { chercher } from '../seance/recherche'
import { useDefilement } from '../composants/defilement'
import { Dash } from '../composants/Dash'
import { Filtres } from '../composants/Filtres'
import { NOMS_FAMILLES, avecMajuscule, dansFamille, type Famille } from '../modele/groupes'
import { FicheExercice } from './FicheExercice'
import { suivre, type Suivi } from '../calculs/suivi'

/** En dessous, la liste se parcourt d'un coup d'œil. */
const RECHERCHE_A_PARTIR_DE = 12

/** Liste des exercices déjà faits, du plus récent au plus ancien. */
export function Progression({ base }: { base: BaseCran }) {
  const [choisi, setChoisi] = useState<string | null>(null)
  const [recherche, setRecherche] = useState('')
  const [filtre, setFiltre] = useState<'progres' | Famille | null>(null)
  const { attributs, remonter } = useDefilement()
  const donnees = useLiveQuery(
    () =>
      base.transaction('r', base.exercices, base.seances, base.series, base.pesees, base.references, async () => {
        const [exercices, seances, series, pesees, references] = await Promise.all([
          base.exercices.toArray(),
          base.seances.toArray(),
          base.series.toArray(),
          base.pesees.toArray(),
          base.references.toArray(),
        ])
        return { exercices, seances: seances.sort(parDate), series, pesees, references }
      }),
    [base],
  )
  if (!donnees) return <main className="ecran" />

  const aujourdhui = dateDuJour()
  const { exercices, references } = donnees
  const suivis = suivre(donnees, aujourdhui)
  const parId = new Map(exercices.map((e) => [e.id, e]))
  const exercice = choisi === null ? undefined : parId.get(choisi)

  if (exercice) {
    return (
      <FicheExercice
        key={exercice.id}
        exercice={exercice}
        suivi={suivis.get(exercice.id)}
        references={references.filter((r) => r.exerciceId === exercice.id)}
        aujourdhui={aujourdhui}
        onFermer={() => setChoisi(null)}
      />
    )
  }

  const idsDeReference = new Set(references.map((r) => r.exerciceId))
  const sansSeance = exercices.filter((e) => !suivis.has(e.id) && idsDeReference.has(e.id))
  // Seuls les filtres qui donnent un résultat sont proposés.
  const tous = [...suivis.values()]
  const enProgres = tous.filter((s) => s.evolution?.sens === 'mieux')
  const familles = NOMS_FAMILLES.filter((f) => tous.some((s) => dansFamille(s.exercice, f)))
  const filtres = [
    ...(enProgres.length > 0 ? [{ valeur: 'progres' as const, nom: 'En progrès' }] : []),
    ...(familles.length > 1 ? familles.map((f) => ({ valeur: f, nom: avecMajuscule(f) })) : []),
  ]
  const actif = filtres.some((f) => f.valeur === filtre) ? filtre : null
  const famille = actif === 'progres' ? null : actif
  const trouves = new Set(chercher(exercices, recherche, famille).map((e) => e.id))
  const faits = (actif === 'progres' ? enProgres : tous).filter((s) => trouves.has(s.exercice.id))
  const anciens = actif === 'progres' ? [] : chercher(sansSeance, recherche, famille)
  const enCours = donnees.seances.find((s) => !s.terminee)
  const enCoursAvecSeries = enCours && donnees.series.some((s) => s.seanceId === enCours.id)

  return (
    <main className="ecran">
      <h1>Progression</h1>
      {suivis.size + sansSeance.length >= RECHERCHE_A_PARTIR_DE && (
        <input
          className="champ"
          type="search"
          placeholder="Chercher un exercice"
          aria-label="Chercher un exercice"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
      )}
      {filtres.length > 0 && tous.length > 1 && (
        <Filtres
          nom="Filtrer les exercices"
          choix={filtres}
          actif={actif}
          onChange={(f) => {
            setFiltre(f)
            remonter()
          }}
        />
      )}
      <div className="defile pile serree" {...attributs}>
        {enCoursAvecSeries && (
          <p className="discret">La séance en cours s'ajoutera ici une fois terminée.</p>
        )}
        {suivis.size === 0 && !enCoursAvecSeries && (
          <>
            <p className="discret">Termine une première séance : tes exercices apparaîtront ici.</p>
            <Dash scene="echauffement" />
          </>
        )}
        {faits.some((s) => s.evolution) && <p className="discret">À droite : évolution sur 3 mois.</p>}
        {faits.map((suivi) => (
          <LigneExercice key={suivi.exercice.id} suivi={suivi} aujourdhui={aujourdhui} onChoix={setChoisi} />
        ))}
        {anciens.length > 0 && (
          <>
            <h2 className="sous-titre">Anciens records, sans date</h2>
            {anciens.map((e) => (
              <button key={e.id} className="ligne" onClick={() => setChoisi(e.id)}>
                <span className="etendu">
                  <span className="nom">{e.nom}</span>
                  <span className="discret petit">
                    {references
                      .filter((r) => r.exerciceId === e.id)
                      .map((r) => texteReference(e, r))
                      .join(' · ')}
                  </span>
                </span>
              </button>
            ))}
          </>
        )}
        {recherche.trim() && faits.length + anciens.length === 0 && (
          <p className="discret">Aucun exercice trouvé parmi ceux que tu as déjà faits.</p>
        )}
      </div>
    </main>
  )
}

interface PropsLigne {
  suivi: Suivi
  aujourdhui: string
  onChoix: (id: string) => void
}

function LigneExercice({ suivi, aujourdhui, onChoix }: PropsLigne) {
  const { exercice, derniere, indicateur, evolution } = suivi
  return (
    <button className="ligne" onClick={() => onChoix(exercice.id)}>
      <span className="etendu">
        <span className="nom">{exercice.nom}</span>
        <span className="discret petit">
          {formaterDate(derniere.date, aujourdhui)} : {resumerSeries(exercice, derniere.series)}
        </span>
      </span>
      {evolution && (
        <span className="evolution">
          <span className={evolution.sens === 'mieux' ? 'mieux' : undefined}>
            {evolution.sens === 'stable' ? 'stable' : texteEcart(exercice, indicateur, evolution)}
          </span>
          <span className="discret petit">{nomIndicateur(exercice, indicateur)}</span>
        </span>
      )}
    </button>
  )
}
