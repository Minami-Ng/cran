import { dateDuJour } from '../calculs/dates'
import { NOM } from '../marque'
import type { BaseCran } from './base'
import { exporterCsv } from './exportCsv'
import { noterSauvegarde } from './rappel'
import { exporter } from './sauvegarde'

const nomDeFichier = (quoi: string) => `${NOM.toLowerCase()}-${quoi}-${dateDuJour()}`

/**
 * Sur téléphone, ouvre la feuille de partage (Fichiers, Mail...). Sur PC, télécharge le fichier.
 * Faux si le partage a été refermé sans rien choisir.
 */
async function remettreFichier(nom: string, contenu: string, type: string): Promise<boolean> {
  const fichier = new File([contenu], nom, { type })
  const tactile = window.matchMedia('(pointer: coarse)').matches
  if (tactile && navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier] })
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
      throw e
    }
  }
  const url = URL.createObjectURL(fichier)
  const lien = document.createElement('a')
  lien.href = url
  lien.download = nom
  lien.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}

/** Sauvegarde complète, à réimporter en cas de besoin. */
export async function sauvegarder(base: BaseCran): Promise<boolean> {
  const moment = Date.now()
  const fait = await remettreFichier(`${nomDeFichier('sauvegarde')}.json`, await exporter(base), 'application/json')
  if (fait) noterSauvegarde(moment)
  return fait
}

/** Tableau pour Excel, Power BI ou Python. Ce n'est pas une sauvegarde : l'app ne sait pas le relire. */
export async function partagerCsv(base: BaseCran): Promise<boolean> {
  return remettreFichier(`${nomDeFichier('export')}.csv`, await exporterCsv(base), 'text/csv')
}
