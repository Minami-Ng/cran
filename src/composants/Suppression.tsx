import { useEffect, useRef, useState } from 'react'

interface Props {
  /** Bouton de départ. Exemple : « Supprimer cette séance ». */
  libelle: string
  /** Ce qui sera perdu, en une phrase. */
  question: string
  /** Bouton qui supprime vraiment. */
  confirmation: string
  onSupprimer: () => void
}

/** Suppression en deux temps : un bouton, puis une question claire. */
export function Suppression({ libelle, question, confirmation, onSupprimer }: Props) {
  const [ouvert, setOuvert] = useState(false)
  const carte = useRef<HTMLDivElement>(null)
  // Le bouton est en bas de page : sans cela, la question s'ouvrirait hors de l'écran.
  useEffect(() => {
    void carte.current?.scrollIntoView?.({ block: 'end' })
  }, [ouvert])

  if (!ouvert) {
    return (
      <button className="danger" onClick={() => setOuvert(true)}>
        {libelle}
      </button>
    )
  }
  return (
    <div className="carte pile" ref={carte}>
      <p>{question}</p>
      <button className="danger" onClick={onSupprimer}>
        {confirmation}
      </button>
      <button className="lien" onClick={() => setOuvert(false)}>
        Annuler
      </button>
    </div>
  )
}
