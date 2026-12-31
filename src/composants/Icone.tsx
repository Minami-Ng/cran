/** Icônes dessinées à la main, en traits. Elles accompagnent toujours un mot, ou un nom lu à voix haute. */
const TRACES = {
  seance: 'M3 9v6 M6 6.5v11 M18 6.5v11 M21 9v6 M6 12h12',
  progression: 'M3 17l5.5-5.5 4 4L21 7 M15.5 7H21v5.5',
  historique: 'M5 5.5h14v14H5z M5 10h14 M9 3v4 M15 3v4',
  reglages: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 5v4 M9 15v4',
  precedent: 'M15 5l-7 7 7 7',
  suivant: 'M9 5l7 7-7 7',
  plus: 'M12 5v14 M5 12h14',
  modifier: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z M13.5 7l3.5 3.5',
  fait: 'M5 12.5l4.5 4.5L19 7.5',
} as const

export function Icone({ nom, taille = 24 }: { nom: keyof typeof TRACES; taille?: number }) {
  return (
    <svg className="icone" width={taille} height={taille} viewBox="0 0 24 24" aria-hidden="true">
      <path d={TRACES[nom]} />
    </svg>
  )
}
