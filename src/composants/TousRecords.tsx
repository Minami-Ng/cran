import { useState, type ReactNode } from 'react'
import { formaterDate, resumerSeries } from '../calculs/format'
import { nomIndicateur, texteEcart } from '../calculs/libelles'
import type { Record, RecordBattu } from '../calculs/vueEnsemble'
import { NOMS_FAMILLES, avecMajuscule, familleDe, type Famille } from '../modele/groupes'
import type { DateJour } from '../modele/types'
import { Filtres } from './Filtres'

interface Props {
  /** La meilleure série de chaque exercice. */
  meilleures: Record[]
  battus: RecordBattu[]
  /** Arrivée depuis le résumé : seulement les records récents. */
  recentsDAbord: boolean
  aujourdhui: DateJour
  /** Anciens records sans date, sous la liste complète. */
  anciens: ReactNode
  onChoix: (id: string) => void
  onFiltre: () => void
  attributs: object
}

/** Tous les records, rangés par famille de muscles ; ou seulement ceux battus récemment, du dernier au premier. */
export function TousRecords(props: Props) {
  const { meilleures, battus, aujourdhui, onChoix } = props
  const [filtre, setFiltre] = useState<'recents' | Famille | null>(props.recentsDAbord && battus.length ? 'recents' : null)
  const groupes = [...NOMS_FAMILLES, null]
    .map((famille) => ({
      famille,
      records: meilleures
        .filter((r) => familleDe(r.suivi.exercice.groupe) === famille)
        .sort((a, b) => a.suivi.exercice.nom.localeCompare(b.suivi.exercice.nom, 'fr')),
    }))
    .filter((g) => g.records.length > 0)
  const familles = groupes.flatMap((g) => g.famille ?? [])
  const choix = [
    ...(battus.length ? [{ valeur: 'recents' as const, nom: 'Battus récemment' }] : []),
    ...(familles.length > 1 ? familles.map((f) => ({ valeur: f, nom: avecMajuscule(f) })) : []),
  ]
  const actif = choix.some((c) => c.valeur === filtre) ? filtre : null

  return (
    <>
      {choix.length > 0 && (
        <Filtres
          nom="Filtrer les records"
          choix={choix}
          actif={actif}
          onChange={(f) => {
            setFiltre(f)
            props.onFiltre()
          }}
        />
      )}
      <div className="defile pile serree" {...props.attributs}>
        {actif === 'recents'
          ? battus.map((r) => (
              <LigneRecord key={r.serie.id} record={r} aujourdhui={aujourdhui} onChoix={onChoix}>
                {r.gain !== null && (
                  <span className="petit mieux">
                    {texteEcart(r.suivi.exercice, r.suivi.indicateur, { ecart: r.gain })}{' '}
                    {r.suivi.indicateur === 'estimation' && nomIndicateur(r.suivi.exercice, 'estimation')}
                  </span>
                )}
              </LigneRecord>
            ))
          : groupes
              .filter((g) => !actif || g.famille === actif)
              .map(({ famille, records }) => (
                <section key={famille} className="pile serree">
                  <h2 className="mois">{famille ? avecMajuscule(famille) : 'Autres'}</h2>
                  {records.map((r) => (
                    <LigneRecord key={r.serie.id} record={r} aujourdhui={aujourdhui} onChoix={onChoix} />
                  ))}
                </section>
              ))}
        {!actif && props.anciens}
      </div>
    </>
  )
}

function LigneRecord(props: { record: Record; aujourdhui: DateJour; onChoix: (id: string) => void; children?: ReactNode }) {
  const { suivi, serie, date } = props.record
  return (
    <button className="ligne" onClick={() => props.onChoix(suivi.exercice.id)}>
      <span className="etendu">
        <span className="nom">{suivi.exercice.nom}</span>
        <span className="discret petit">{formaterDate(date, props.aujourdhui)}</span>
      </span>
      <span className="evolution">
        <strong>{resumerSeries(suivi.exercice, [serie])}</strong>
        {props.children}
      </span>
    </button>
  )
}
