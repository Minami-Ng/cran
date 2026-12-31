export interface Choix<T> {
  valeur: T
  nom: string
}

/** Une ligne de filtres qui glisse sur le côté. Toucher le filtre actif l'enlève. */
export function Filtres<T extends string>(props: {
  nom: string
  choix: Choix<T>[]
  actif: T | null
  onChange: (valeur: T | null) => void
}) {
  const { nom, choix, actif, onChange } = props
  return (
    <div className="filtres" role="group" aria-label={nom}>
      <button aria-pressed={actif === null} onClick={() => onChange(null)}>
        Tous
      </button>
      {choix.map((c) => (
        <button key={c.valeur} aria-pressed={actif === c.valeur} onClick={() => onChange(actif === c.valeur ? null : c.valeur)}>
          {c.nom}
        </button>
      ))}
    </div>
  )
}
