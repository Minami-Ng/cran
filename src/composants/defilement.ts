import { useMemo, type UIEvent } from 'react'

/** Retrouve une liste là où on l'avait laissée quand on referme la fiche ouverte depuis cette liste. */
export function useDefilement() {
  return useMemo(() => {
    let position = 0
    let liste: HTMLElement | null = null
    return {
      attributs: {
        ref: (element: HTMLElement | null) => {
          liste = element
          if (element) element.scrollTop = position
        },
        onScroll: (e: UIEvent<HTMLElement>) => {
          position = e.currentTarget.scrollTop
        },
      },
      remonter: () => {
        position = 0
        if (liste) liste.scrollTop = 0
      },
    }
  }, [])
}
