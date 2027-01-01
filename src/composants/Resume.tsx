import { formaterDate, formaterEstimation, formaterNombre, resumerSeries } from '../calculs/format'
import { texteEcart } from '../calculs/libelles'
import type { Suivi } from '../calculs/suivi'
import type { PartDeFamille, Repere, Semaine } from '../calculs/vueEnsemble'
import { avecMajuscule } from '../modele/groupes'
import type { DateJour, Exercice } from '../modele/types'
import { Jauge, LigneObjectif } from './Objectif'

const UNE_DECIMALE = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })
const pluriel = (nombre: number) => (nombre >= 2 ? 's' : '')

interface Props {
  reperes: Repere[]
  enProgres: number
  recordsBattus: number
  /** Exercices qui ont un objectif, avec leur suivi s'ils ont déjà été faits. */
  objectifs: { exercice: Exercice; suivi: Suivi | undefined }[]
  semaines: Semaine[]
  familles: PartDeFamille[]
  aujourdhui: DateJour
  onExercice: (id: string) => void
  onProgres: () => void
  onRecords: () => void
}

/** L'essentiel en une page : la force du moment, ce qui avance, la régularité, l'équilibre entre les muscles. */
export function Resume(props: Props) {
  const { reperes, enProgres, recordsBattus, objectifs, semaines, familles, aujourdhui, onExercice } = props
  return (
    <>
      {reperes.length > 0 && (
        <section className="carte" aria-label="Ma force">
          <h2>Ma force</h2>
          <p className="discret petit">La charge que tu pourrais soulever une fois (1RM estimé)</p>
          {reperes.map((r) => (
            <LigneForce key={r.exercice.id} repere={r} aujourdhui={aujourdhui} onChoix={onExercice} />
          ))}
        </section>
      )}
      {/* Jamais de zéro : il se lirait comme un reproche. */}
      {enProgres + recordsBattus > 0 && (
        <section className="pile serree">
          <h2 className="sous-titre">Ces 3 derniers mois</h2>
          <div className="tuiles">
            {enProgres > 0 && (
              <button className="carte tuile" onClick={props.onProgres}>
                <strong>{enProgres}</strong> exercice{pluriel(enProgres)} en progrès
              </button>
            )}
            {recordsBattus > 0 && (
              <button className="carte tuile" onClick={props.onRecords}>
                <strong>{recordsBattus}</strong> record{pluriel(recordsBattus)} battu{pluriel(recordsBattus)}
              </button>
            )}
          </div>
        </section>
      )}
      {objectifs.length > 0 && (
        <section className="carte" aria-label="Mes objectifs">
          <h2>Mes objectifs</h2>
          {objectifs.map(({ exercice, suivi }) => (
            <button key={exercice.id} className="repere-force" onClick={() => onExercice(exercice.id)}>
              <span>{exercice.nom}</span>
              <LigneObjectif exercice={exercice} seances={suivi?.seances ?? []} series={suivi?.series ?? []} />
            </button>
          ))}
        </section>
      )}
      {semaines.length > 0 && <Regularite semaines={semaines} aujourdhui={aujourdhui} />}
      {familles.length > 1 && <Equilibre familles={familles} />}
      {reperes.length > 0 && (
        <details className="discret">
          <summary>Comprendre ces chiffres</summary>
          <div className="pile serree">
            <p>
              Ma force : le meilleur 1RM estimé des 4 semaines avant ta dernière séance de l'exercice. Une séance légère ne
              le fait donc pas baisser. La barre le compare à ton meilleur niveau de toujours.
            </p>
            <p>
              « 1,5 x ton poids » : ce chiffre divisé par ton poids du corps, à la barre, aux tractions et aux dips. Pour ces
              deux derniers, ton poids est compris dans la charge.
            </p>
            <p>Un exercice par grand mouvement : squat, soulevé de terre, tirage et développé. C'est celui que tu fais le plus.</p>
          </div>
        </details>
      )}
    </>
  )
}

function LigneForce(props: { repere: Repere; aujourdhui: DateJour; onChoix: (id: string) => void }) {
  const { exercice, niveau, serie, part, progres, foisPoids, poidsApproximatif } = props.repere
  return (
    <button className="repere-force" onClick={() => props.onChoix(exercice.id)}>
      <span className="rangee">
        <span>{exercice.nom}</span>
        <strong className="chiffre">{formaterEstimation(niveau.valeur)}</strong>
      </span>
      <span className="rangee discret petit">
        <span>
          {resumerSeries(exercice, [serie])}, le {formaterDate(niveau.date, props.aujourdhui)}
        </span>
        {foisPoids !== null && (
          <span>
            {poidsApproximatif && 'environ '}
            {UNE_DECIMALE.format(foisPoids)} x ton poids
          </span>
        )}
      </span>
      {part !== null && (
        <>
          {part < 1 && <Jauge part={part} />}
          <span className="rangee petit niveau">
            {part < 1 ? (
              <span className="discret">{Math.min(99, Math.round(part * 100))} % de ton meilleur niveau</span>
            ) : (
              <span className="mieux">Ton meilleur niveau</span>
            )}
            {progres && <span className="mieux">{texteEcart(exercice, 'estimation', progres)} en 3 mois</span>}
          </span>
        </>
      )}
    </button>
  )
}

/** Un carré par séance : on compte d'un coup d'œil, sans axe. */
function Regularite({ semaines, aujourdhui }: { semaines: Semaine[]; aujourdhui: DateJour }) {
  const completes = semaines.slice(0, -1)
  const total = semaines.reduce((n, s) => n + s.seances, 0)
  const moyenne = completes.reduce((n, s) => n + s.seances, 0) / completes.length
  return (
    <section className="carte" aria-label="Ma régularité">
      <h2>Ma régularité</h2>
      {completes.length >= 2 ? (
        <p>
          <strong className="chiffre">{UNE_DECIMALE.format(moyenne)}</strong> séance{pluriel(moyenne)} par semaine en moyenne
        </p>
      ) : (
        <p>
          <strong className="chiffre">{total}</strong> séance{pluriel(total)}{' '}
          {completes.length ? 'en 2 semaines' : 'cette semaine'}
        </p>
      )}
      {completes.length > 0 && (
        <>
          <div
            className="semaines"
            role="img"
            aria-label={`Séances par semaine, de la plus ancienne à celle en cours : ${semaines.map((s) => s.seances).join(', ')}`}
          >
            {semaines.map((s) => (
              <span key={s.lundi}>
                {Array.from({ length: s.seances }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
            ))}
          </div>
          <p className="rangee discret petit">
            <span>Semaine du {formaterDate(semaines[0]!.lundi, aujourdhui)}</span>
            <span>Cette semaine</span>
          </p>
        </>
      )}
    </section>
  )
}

function Equilibre({ familles }: { familles: PartDeFamille[] }) {
  const maximum = Math.max(...familles.map((f) => f.series))
  return (
    <section className="carte" aria-label="Mon équilibre">
      <h2>Mon équilibre</h2>
      <p className="discret petit">Séries par muscle principal, ces 4 dernières semaines</p>
      <dl className="equilibre">
        {familles.map(({ famille, series }) => (
          <div key={famille}>
            <dt>{avecMajuscule(famille)}</dt>
            <dd>
              {/* 2,5rem : la place du nombre, pour que les barres restent proportionnelles. */}
              <span className="barre" style={{ width: `calc((100% - 2.5rem) * ${series / maximum})` }} />
              {formaterNombre(series)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
