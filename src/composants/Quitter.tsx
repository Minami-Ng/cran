interface Props {
  seance: string
  /** Séries déjà notées, au moins une. */
  nombre: number
  onContinuer: () => void
  onPause: () => void
  onTerminer: () => void
  onAbandonner: () => void
}

/** Ce qu'on peut faire d'une séance commencée. Abandonner s'annule depuis l'accueil. */
export function Quitter({ seance, nombre, ...actions }: Props) {
  const pluriel = nombre > 1 ? 's' : ''
  return (
    <section className="feuille" role="dialog" aria-label="Quitter la séance">
      <div className="defile pile">
        <h1>Quitter la séance ?</h1>
        <p className="discret">
          {seance} : {nombre} série{pluriel} notée{pluriel}.
        </p>
      </div>
      <div className="bas pile">
        <button onClick={actions.onPause}>Faire une pause, reprendre plus tard</button>
        <button onClick={actions.onTerminer}>Terminer et enregistrer</button>
        <button className="danger" onClick={actions.onAbandonner}>
          Abandonner, ne rien garder
        </button>
        <button className="principal" onClick={actions.onContinuer}>
          Continuer la séance
        </button>
      </div>
    </section>
  )
}
