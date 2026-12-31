import prete from '../images/mascotte.svg'
import fiere from '../images/mascotte-fiere.svg'

/**
 * Maousse, l'éléphant qui n'oublie jamais ta dernière séance. Présent aux moments calmes seulement :
 * accueil, fin de séance, pages encore vides. Jamais pendant une série, jamais pour faire un reproche.
 */
export function Mascotte({ contente = false }: { contente?: boolean }) {
  return <img key={String(contente)} className={contente ? 'mascotte contente' : 'mascotte'} src={contente ? fiere : prete} alt="" />
}
