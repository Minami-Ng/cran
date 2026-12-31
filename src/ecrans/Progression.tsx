import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { dateDuJour, parDate } from '../calculs/dates'
import { formaterCharge, formaterDate, resumerSeries } from '../calculs/format'
import { nomIndicateur, texteCible, texteEcart, texteReference } from '../calculs/libelles'
import { etatObjectif, texteObjectif } from '../calculs/objectif'
import { suivre, type Suivi } from '../calculs/suivi'
import { pasEncoreFaits, vueEnsemble, type APrevoir } from '../calculs/vueEnsemble'
import { CourbeAVenir } from '../composants/CourbeAVenir'
import { useDefilement } from '../composants/defilement'
import { Filtres } from '../composants/Filtres'
import { MiniCourbe } from '../composants/MiniCourbe'
import { Jauge } from '../composants/Objectif'
import { NOMS_FAMILLES, avecMajuscule, dansFamille, type Famille } from '../modele/groupes'
import type { Exercice, ExercicePrevu, Seance, Serie } from '../modele/types'
import { chercher } from '../seance/recherche'
import { FicheExercice } from './FicheExercice'

/** En dessous, la liste se parcourt d'un coup d'œil. */
const RECHERCHE_A_PARTIR_DE = 12

interface Props {
  base: BaseCran
  /** Aller à l'onglet Séance. */
  onSeance: () => void
}

/** Un bilan, puis les exercices : ceux déjà faits, du plus récent au plus ancien, et ceux qui restent à découvrir. */
export function Progression({ base, onSeance }: Props) {
  const [choisi, setChoisi] = useState<string | null>(null)
  const [recherche, setRecherche] = useState('')
  const [filtre, setFiltre] = useState<'progres' | 'records' | 'objectifs' | Famille | null>(null)
  const { attributs, remonter } = useDefilement()
  const donnees = useLiveQuery(
    () =>
      base.transaction('r', [base.exercices, base.modeles, base.seances, base.series, base.pesees, base.references], async () => {
        const [exercices, modeles, seances, series, pesees, references] = await Promise.all([
          base.exercices.toArray(),
          base.modeles.orderBy('nom').toArray(),
          base.seances.toArray(),
          base.series.toArray(),
          base.pesees.toArray(),
          base.references.toArray(),
        ])
        const aujourdhui = dateDuJour()
        seances.sort(parDate)
        // Calculé ici, et non à chaque lettre tapée dans la recherche.
        const suivis = suivre({ exercices, seances, series, pesees }, aujourdhui)
        return {
          aujourdhui,
          exercices,
          modeles,
          seances,
          series,
          references,
          suivis,
          vue: vueEnsemble(suivis.values(), seances, aujourdhui),
        }
      }),
    [base],
  )
  if (!donnees) return <main className="ecran" />

  const { aujourdhui, exercices, modeles, references, suivis, vue } = donnees
  const parId = new Map(exercices.map((e) => [e.id, e]))
  const exercice = choisi === null ? undefined : parId.get(choisi)

  if (exercice) {
    return (
      <FicheExercice
        key={exercice.id}
        base={base}
        exercice={exercice}
        suivi={suivis.get(exercice.id)}
        prevu={modeles.flatMap((m) => m.exercices).find((e) => e.exerciceId === exercice.id)}
        references={references.filter((r) => r.exerciceId === exercice.id)}
        aujourdhui={aujourdhui}
        onFermer={() => setChoisi(null)}
      />
    )
  }

  const enCours = donnees.seances.find((s) => !s.terminee)
  const enCoursAvecSeries = enCours && donnees.series.some((s) => s.seanceId === enCours.id)
  const idsDeReference = new Set(references.map((r) => r.exerciceId))
  const sansSeance = exercices.filter((e) => !suivis.has(e.id) && idsDeReference.has(e.id))
  const aVenir = pasEncoreFaits(modeles, parId, (id) => suivis.has(id))
  const tous = [...suivis.values()]
  const anciens = (liste: Exercice[]) =>
    liste.length > 0 && (
      <>
        <h2 className="sous-titre">Anciens records, sans date</h2>
        {liste.map((e) => (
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
    )

  if (tous.length === 0) {
    return (
      <main className="ecran">
        <h1>Progression</h1>
        <div className="defile pile serree" {...attributs}>
          <CourbeAVenir />
          {enCoursAvecSeries && <p className="discret">La séance en cours s'ajoutera ici une fois terminée.</p>}
          {anciens(sansSeance)}
          {aVenir.length > 0 && (
            <>
              <h2 className="sous-titre">Tes points de départ</h2>
              <p className="discret">Touche un exercice pour te fixer un objectif.</p>
              <ListeAVenir groupes={aVenir} onChoix={setChoisi} />
            </>
          )}
        </div>
        <div className="bas pile">
          <button className="principal" onClick={onSeance}>
            {enCours ? 'Continuer la séance' : aVenir.length > 0 ? 'Choisir ma séance' : 'Préparer ma première séance'}
          </button>
        </div>
      </main>
    )
  }

  // Seuls les filtres qui donnent un résultat sont proposés.
  const FILTRES = {
    progres: { nom: 'En progrès', garder: (s: Suivi) => s.evolution?.sens === 'mieux' },
    records: { nom: 'Records', garder: (s: Suivi) => vue.avecRecord.has(s.exercice.id) },
    objectifs: { nom: 'Objectifs', garder: (s: Suivi) => s.exercice.objectif !== undefined },
  }
  const familles = NOMS_FAMILLES.filter((f) => tous.some((s) => dansFamille(s.exercice, f)))
  const filtres = [
    ...(['progres', 'records', 'objectifs'] as const)
      .filter((f) => tous.some(FILTRES[f].garder))
      .map((f) => ({ valeur: f, nom: FILTRES[f].nom })),
    ...(familles.length > 1 ? familles.map((f) => ({ valeur: f, nom: avecMajuscule(f) })) : []),
  ]
  const actif = filtres.some((f) => f.valeur === filtre) ? filtre : null
  const special = actif === 'progres' || actif === 'records' || actif === 'objectifs' ? FILTRES[actif] : null
  const famille = special ? null : (actif as Famille | null)
  const trouves = new Set(chercher(exercices, recherche, famille).map((e) => e.id))
  const faits = tous.filter((s) => trouves.has(s.exercice.id) && (!special || special.garder(s)))
  const avecReference = special ? [] : sansSeance.filter((e) => trouves.has(e.id))
  const restants = special
    ? []
    : aVenir
        .map((g) => ({ ...g, exercices: g.exercices.filter((e) => trouves.has(e.exercice.id)) }))
        .filter((g) => g.exercices.length > 0)
  const nombreRestants = restants.reduce((n, g) => n + g.exercices.length, 0)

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
        {enCoursAvecSeries && <p className="discret">La séance en cours s'ajoutera ici une fois terminée.</p>}
        {!tous.some((s) => s.evolution) ? (
          <p className="discret">Refais un de ces exercices : son évolution s'affichera à droite.</p>
        ) : (
          !actif && !recherche.trim() && <VueEnsemble {...vue} />
        )}
        {faits.map((suivi) => (
          <LigneExercice key={suivi.exercice.id} suivi={suivi} aujourdhui={aujourdhui} onChoix={setChoisi} />
        ))}
        {anciens(avecReference)}
        {nombreRestants > 0 && (
          // Une recherche ou un filtre doit montrer ce qu'il trouve, sans appui de plus.
          <details key={String(Boolean(actif || recherche.trim()))} open={Boolean(actif || recherche.trim())}>
            <summary>Pas encore faits ({nombreRestants})</summary>
            <div className="pile serree">
              <ListeAVenir groupes={restants} onChoix={setChoisi} />
            </div>
          </details>
        )}
        {faits.length + avecReference.length + nombreRestants === 0 && (
          <p className="discret">Aucun exercice trouvé.</p>
        )}
      </div>
    </main>
  )
}

/** Trois chiffres au plus, et jamais de zéro : il se lirait comme un reproche. */
function VueEnsemble({ seances, enProgres, records }: { seances: number; enProgres: number; records: number }) {
  const chiffres = [
    { valeur: seances, nom: seances > 1 ? 'séances' : 'séance' },
    { valeur: enProgres, nom: 'en progrès' },
    { valeur: records, nom: records > 1 ? 'records battus' : 'record battu' },
  ].filter((c) => c.valeur > 0)
  return (
    <section className="pile serree">
      <h2>Ces 3 derniers mois</h2>
      <div className="chiffres">
        {chiffres.map(({ valeur, nom }) => (
          <p key={nom} className="carte">
            <strong>{valeur}</strong>
            <span className="discret petit">{nom}</span>
          </p>
        ))}
      </div>
    </section>
  )
}

interface PropsLigne {
  suivi: Suivi
  aujourdhui: string
  onChoix: (id: string) => void
}

function LigneExercice({ suivi, aujourdhui, onChoix }: PropsLigne) {
  const { exercice, derniere, courbes, indicateur, evolution } = suivi
  const points = courbes.find((c) => c.indicateur === indicateur)!.points
  return (
    <button className="ligne" onClick={() => onChoix(exercice.id)}>
      <span className="etendu">
        <span className="nom">{exercice.nom}</span>
        <span className="discret petit">
          {formaterDate(derniere.date, aujourdhui)} : {resumerSeries(exercice, derniere.series)}
        </span>
        <LigneObjectif exercice={exercice} seances={suivi.seances} series={suivi.series} />
      </span>
      {evolution && (
        <>
          <MiniCourbe points={points.slice(points.indexOf(evolution.de), points.indexOf(evolution.a) + 1)} />
          <span className="evolution">
            <span className={evolution.sens === 'mieux' ? 'mieux' : undefined}>
              {evolution.sens === 'stable' ? 'stable' : texteEcart(exercice, indicateur, evolution)}
            </span>
            <span className="discret petit">{nomIndicateur(exercice, indicateur)}</span>
          </span>
        </>
      )}
    </button>
  )
}

function LigneObjectif({ exercice, seances, series }: { exercice: Exercice; seances: Seance[]; series: Serie[] }) {
  if (!exercice.objectif) return null
  const { atteintLe, part } = etatObjectif(exercice, exercice.objectif, seances, series)
  const texte = texteObjectif(exercice, exercice.objectif)
  return (
    <span className="petit objectif">
      {atteintLe ? <span className="mieux">Objectif atteint : {texte}</span> : <span>Objectif {texte}</span>}
      {!atteintLe && part !== null && <Jauge part={part} />}
    </span>
  )
}

/** Exercices du programme jamais faits, sous le nom de leur séance. */
function ListeAVenir({ groupes, onChoix }: { groupes: APrevoir[]; onChoix: (id: string) => void }) {
  return groupes.map(({ modele, exercices }) => (
    <section key={modele.id} className="pile serree">
      <h3 className="sous-titre discret">{modele.nom}</h3>
      {exercices.map(({ exercice, prevu }) => (
        <button key={exercice.id} className="ligne" onClick={() => onChoix(exercice.id)}>
          <span className="etendu">
            <span className="nom">{exercice.nom}</span>
            <span className="discret petit">{texteDepart(exercice, prevu)}</span>
            <LigneObjectif exercice={exercice} seances={[]} series={[]} />
          </span>
        </button>
      ))}
    </section>
  ))
}

/** « Départ 40 kg · 3 x 5 à 8 reps ». */
function texteDepart(exercice: Exercice, prevu: ExercicePrevu): string {
  const cible = texteCible(exercice, { ...prevu, effort: undefined })
  return prevu.chargeDepart ? `Départ ${formaterCharge(prevu.chargeDepart)} · ${cible}` : cible
}
