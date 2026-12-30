import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { BaseCran } from '../base/base'
import { enregistrerPesee } from '../base/pesees'
import { dateDuJour } from '../calculs/dates'
import { formaterCharge, formaterDate } from '../calculs/format'
import type { Pesee } from '../modele/types'
import { ChampDate } from './ChampDate'
import { Compteur } from './Compteur'

interface Info {
  texte: string
  erreur?: boolean
  annuler?: () => Promise<unknown>
}

/** Noter une pesée, corriger ou retirer une ancienne. */
export function PoidsDuCorps({ base, onFermer }: { base: BaseCran; onFermer: () => void }) {
  const aujourdhui = dateDuJour()
  const [date, setDate] = useState(aujourdhui)
  /** Valeur changée à la main ; null tant qu'on n'a touché à rien. */
  const [saisi, setSaisi] = useState<number | null>(null)
  const [info, setInfo] = useState<Info | null>(null)
  const pesees = useLiveQuery(() => base.pesees.orderBy('date').reverse().toArray(), [base])
  if (!pesees) return <main className="ecran" />

  const existante = pesees.find((p) => p.date === date)
  const valeur = saisi ?? existante?.valeur ?? pesees[0]?.valeur
  const jour = formaterDate(date, aujourdhui)

  async function executer(action: () => Promise<Info>) {
    try {
      setInfo(await action())
      setSaisi(null)
    } catch (e) {
      console.error(e)
      setInfo({ texte: e instanceof Error ? e.message : 'Non enregistré.', erreur: true })
    }
  }

  const choisir = (nouvelle: string) => {
    setDate(nouvelle)
    setSaisi(null)
    setInfo(null)
  }

  const enregistrer = () =>
    executer(async () => {
      if (valeur === undefined) throw new Error("Indique d'abord ton poids.")
      await enregistrerPesee(base, { date, valeur })
      return {
        texte: `Enregistré : ${formaterCharge(valeur)}, le ${jour}`,
        annuler: () => (existante ? base.pesees.put(existante) : base.pesees.delete(date)),
      }
    })

  const supprimer = (pesee: Pesee) =>
    executer(async () => {
      await base.pesees.delete(pesee.date)
      setDate(aujourdhui)
      return { texte: `Pesée du ${jour} supprimée`, annuler: () => base.pesees.put(pesee) }
    })

  return (
    <section className="feuille" role="dialog" aria-label="Poids du corps">
      <header>
        <h2>Poids du corps</h2>
        <button onClick={onFermer}>Fermer</button>
      </header>
      <div className="defile pile serree">
        <p className="discret">
          Sert à calculer le 1RM estimé des tractions et des dips : l'app prend la pesée la plus proche de chaque
          séance. Une pesée tous les deux mois suffit.
        </p>
        {pesees.map((p) => (
          <button
            key={p.date}
            className="ligne"
            aria-pressed={p.date === date}
            onClick={() => choisir(p.date)}
          >
            <span>{formaterCharge(p.valeur)}</span>
            <span className="discret">{formaterDate(p.date, aujourdhui)}</span>
          </button>
        ))}
      </div>
      <div className="bas pile">
        {info && (
          <div className="info">
            <span aria-live="polite" className={info.erreur ? 'alerte' : 'discret'}>
              {info.texte}
            </span>
            {info.annuler && (
              <button
                onClick={() =>
                  executer(async () => {
                    await info.annuler!()
                    return { texte: 'Annulé' }
                  })
                }
              >
                Annuler
              </button>
            )}
          </div>
        )}
        <Compteur
          key={date}
          nom="Poids"
          valeur={valeur}
          unite="kg"
          pas={0.5}
          min={1}
          onChange={(nouveau) => {
            setSaisi(nouveau)
            setInfo(null)
          }}
        />
        <ChampDate valeur={date} onChange={choisir} />
        {existante && (
          <button className="danger" onClick={() => supprimer(existante)}>
            Supprimer la pesée du {jour}
          </button>
        )}
        <button className="principal" onClick={enregistrer}>
          {existante ? `Corriger la pesée du ${jour}` : 'Enregistrer'}
        </button>
      </div>
    </section>
  )
}
