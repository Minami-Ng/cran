import bond from '../images/bond.svg'

/** Avant la première séance : ce que la page montrera, sans aucun faux chiffre. */
export function CourbeAVenir() {
  const points = [[24, 124], [92, 112], [160, 88], [222, 74]] as const
  return (
    <figure className="carte courbe-a-venir">
      <svg viewBox="0 0 340 148" aria-hidden="true">
        {[34, 82, 130].map((y) => (
          <line key={y} className="grille" x1="8" x2="332" y1={y} y2={y} />
        ))}
        <polyline className="ligne-pause" points={points.map((p) => p.join()).join(' ')} />
        {points.map(([x, y]) => (
          <circle key={x} className="place" cx={x} cy={y} r="5" />
        ))}
        <image href={bond} x="226" y="0" width="112" height="100" />
      </svg>
      <figcaption>
        <strong>Ta courbe se dessinera ici</strong>
        <span className="discret">1re séance : tes charges et tes records.</span>
        <span className="discret">2e séance : ta courbe et ton évolution.</span>
      </figcaption>
    </figure>
  )
}
