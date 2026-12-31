import type { Point } from '../calculs/progression'
import { ecartEnJours } from '../calculs/dates'

const [L, H, MARGE] = [56, 28, 4]

/** La tendance d'un coup d'œil, sans axe ni chiffre : la valeur est écrite à côté. Au moins deux points. */
export function MiniCourbe({ points }: { points: Point[] }) {
  const valeurs = points.map((p) => p.valeur)
  const [bas, haut] = [Math.min(...valeurs), Math.max(...valeurs)]
  const duree = ecartEnJours(points[0]!.date, points.at(-1)!.date)
  const positions = points.map((p, i) => [
    // Plusieurs séances le même jour : réparties, plutôt que l'une sur l'autre.
    MARGE + (duree ? ecartEnJours(points[0]!.date, p.date) / duree : i / (points.length - 1)) * (L - 2 * MARGE),
    haut === bas ? H / 2 : H - MARGE - ((p.valeur - bas) / (haut - bas)) * (H - 2 * MARGE),
  ])
  const [x, y] = positions.at(-1)!
  return (
    <svg className="mini-courbe" width={L} height={H} aria-hidden="true">
      <polyline points={positions.map((p) => p.join()).join(' ')} />
      <circle cx={x} cy={y} r={3} />
    </svg>
  )
}
