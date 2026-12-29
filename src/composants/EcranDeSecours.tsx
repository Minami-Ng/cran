import { Component, type ReactNode } from 'react'

/** Affiche un message au lieu d'un écran vide si l'affichage plante. Les séries, elles, sont déjà en base. */
export class EcranDeSecours extends Component<{ children: ReactNode }, { plante: boolean }> {
  override state = { plante: false }

  static getDerivedStateFromError() {
    return { plante: true }
  }

  override componentDidCatch(erreur: unknown) {
    console.error(erreur)
  }

  override render() {
    if (!this.state.plante) return this.props.children
    return (
      <div className="app">
        <main className="ecran">
          <div className="defile pile">
            <h1>Un problème d'affichage est survenu</h1>
            <p>Les séries que tu as validées sont enregistrées.</p>
          </div>
          <div className="bas pile">
            <button className="principal" onClick={() => window.location.reload()}>
              Recharger l'app
            </button>
          </div>
        </main>
      </div>
    )
  }
}
