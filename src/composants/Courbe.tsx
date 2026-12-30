import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { graduations, graduationsDates, pauseEntre, plusProche } from '../calculs/courbe'
import { dateDuJour, ecartEnJours } from '../calculs/dates'
import { formaterDate, formaterNombre } from '../calculs/format'
import { texteValeur, titreCourbe, uniteDe } from '../calculs/libelles'
import type { Indicateur, Point } from '../calculs/progression'
import type { Exercice } from '../modele/types'

const HAUTEUR = 220
const MARGE = { haut: 12, droite: 14, bas: 26, gauche: 40 }
/** En dessous de cet écart entre deux points, les ronds se toucheraient : seule la ligne reste. */
const ESPACE_MIN_ROND = 14

interface Props {
  exercice: Exercice
  indicateur: Indicateur
  /** Au moins un point, du plus ancien au plus récent. */
  points: Point[]
}

/** Courbe d'un seul indicateur. Toucher ou faire glisser le doigt affiche la date et la valeur au-dessus. */
export function Courbe({ exercice, indicateur, points }: Props) {
  const cadre = useRef<HTMLDivElement>(null)
  const [largeur, setLargeur] = useState(320)
  const [choisi, setChoisi] = useState(points.length - 1)

  // Mesure la place disponible : le texte garde ainsi sa taille normale au lieu d'être étiré.
  useLayoutEffect(() => {
    const element = cadre.current!
    const mesurer = () => setLargeur(element.clientWidth || 320)
    mesurer()
    if (typeof ResizeObserver === 'undefined') return
    const observateur = new ResizeObserver(mesurer)
    observateur.observe(element)
    return () => observateur.disconnect()
  }, [])

  const debut = points[0]!.date
  const fin = points.at(-1)!.date
  const duree = ecartEnJours(debut, fin)
  const gauche = MARGE.gauche
  const droite = largeur - MARGE.droite
  const base = HAUTEUR - MARGE.bas
  const axe = graduations(
    points.map((p) => p.valeur),
    uniteDe(exercice, indicateur) !== 'kg',
  )
  const bas = axe[0]!
  const haut = axe.at(-1)!
  // Une seule date : le point est au milieu.
  const xDate = (date: string) =>
    duree === 0 ? (gauche + droite) / 2 : gauche + 6 + (ecartEnJours(debut, date) / duree) * (droite - gauche - 12)
  const y = (valeur: number) => base - ((valeur - bas) / (haut - bas)) * (base - MARGE.haut)
  const positions = points.map((p) => xDate(p.date))

  const index = Math.min(choisi, points.length - 1)
  const point = points[index]!
  const pauses = points.map((p, i) => (i === 0 ? 0 : pauseEntre(points[i - 1]!.date, p.date)))
  const plusLongue = Math.max(...pauses)
  const avecRonds = points.length === 1 || (droite - gauche) / (points.length - 1) >= ESPACE_MIN_ROND

  // Un tracé par type de trait : plein entre deux séances rapprochées, pointillé pendant une pause.
  const trace = (pause: boolean) =>
    points
      .map((p, i) =>
        i > 0 && pauses[i]! > 0 === pause
          ? `M${positions[i - 1]!} ${y(points[i - 1]!.valeur)}L${positions[i]!} ${y(p.valeur)}`
          : '',
      )
      .join('')

  function viser(e: PointerEvent<HTMLDivElement>) {
    setChoisi(plusProche(positions, e.clientX - e.currentTarget.getBoundingClientRect().left))
  }

  function auClavier(e: KeyboardEvent) {
    const cible = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: points.length - 1 }[e.key]
    if (cible === undefined) return
    e.preventDefault()
    setChoisi(Math.max(0, Math.min(points.length - 1, cible)))
  }

  const titre = titreCourbe(exercice, indicateur)
  const dateChoisie = formaterDate(point.date, dateDuJour())
  const valeurChoisie = texteValeur(exercice, indicateur, point)

  return (
    <div className="carte courbe">
      <h3>{titre}</h3>
      <p className="lecture">
        <strong>{valeurChoisie}</strong>
        <span className="discret">
          {' '}
          le {dateChoisie}
          {point.approximatif && ', poids approximatif'}
        </span>
      </p>
      <div
        ref={cadre}
        className="trace"
        role="slider"
        tabIndex={0}
        aria-label={titre}
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={index + 1}
        aria-valuetext={`${dateChoisie} : ${valeurChoisie}`}
        onPointerDown={viser}
        onPointerMove={viser}
        onKeyDown={auClavier}
      >
        <svg width={largeur} height={HAUTEUR} aria-hidden="true">
          {axe.map((valeur) => (
            <g key={valeur}>
              <line className="grille" x1={gauche} x2={droite} y1={y(valeur)} y2={y(valeur)} />
              <text x={gauche - 8} y={y(valeur)} dy="0.35em" textAnchor="end">
                {formaterNombre(valeur)}
              </text>
            </g>
          ))}
          {graduationsDates(debut, fin).map(({ date, texte }) => {
            const x = xDate(date)
            return (
              <g key={date}>
                <line className="grille" x1={x} x2={x} y1={base} y2={base + 5} />
                <text x={Math.min(x, droite - 14)} y={HAUTEUR - 6} textAnchor="middle">
                  {texte}
                </text>
              </g>
            )
          })}
          <line className="curseur" x1={positions[index]} x2={positions[index]} y1={MARGE.haut} y2={base} />
          <path className="ligne-pause" d={trace(true)} />
          <path className="ligne-courbe" d={trace(false)} />
          {avecRonds &&
            points.map((p, i) => <circle key={p.seanceId} className="rond" cx={positions[i]} cy={y(p.valeur)} r={4} />)}
          <circle className="rond choisi" cx={positions[index]} cy={y(point.valeur)} r={7} />
        </svg>
      </div>
      {points.length === 1 ? (
        <p className="discret petit">Une seule séance pour l'instant : la ligne apparaîtra à la prochaine.</p>
      ) : (
        <p className="discret petit">
          Touche la courbe pour voir une autre séance.
          {plusLongue > 0 &&
            ` Pointillés : plus de 4 semaines sans cet exercice (au plus long, ${Math.round(plusLongue / 7)} semaines).`}
        </p>
      )}
    </div>
  )
}
