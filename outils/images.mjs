/**
 * Dessine la mascotte et les icônes de l'app. Aucune bibliothèque à installer : les icônes PNG sont photographiées
 * avec Edge ou Chrome, déjà présent sur le PC.
 *
 * Usage : node outils/images.mjs
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CADRES, icone, SCENES, svg } from './dash.mjs'

for (const [nom, dessiner] of Object.entries(SCENES)) writeFileSync(`src/images/${nom}.svg`, svg(dessiner(), CADRES[nom]))
writeFileSync('public/icone.svg', icone(96))

// --- Photos de l'icône, en carré plein : c'est le téléphone qui arrondit les coins.
const navigateur = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find(existsSync)
if (!navigateur) throw new Error('Edge ou Chrome est nécessaire pour fabriquer les icônes PNG.')

const pause = (ms) => new Promise((ok) => setTimeout(ok, ms))
const profil = mkdtempSync(join(tmpdir(), 'icones-'))
const programme = spawn(navigateur, ['--headless=new', '--remote-debugging-port=9431', `--user-data-dir=${profil}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' })
try {
  let page
  for (let i = 0; i < 40 && !page; i++) {
    await pause(250)
    page = await fetch('http://127.0.0.1:9431/json')
      .then((r) => r.json())
      .then((onglets) => onglets.find((o) => o.type === 'page'))
      .catch(() => null)
  }
  const prise = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((ok) => (prise.onopen = ok))
  let numero = 0
  const commande = (method, params = {}) =>
    new Promise((ok) => {
      const id = ++numero
      const ecouter = ({ data }) => {
        const reponse = JSON.parse(data)
        if (reponse.id !== id) return
        prise.removeEventListener('message', ecouter)
        ok(reponse.result)
      }
      prise.addEventListener('message', ecouter)
      prise.send(JSON.stringify({ id, method, params }))
    })
  for (const taille of [180, 192, 512]) {
    const html = `<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${icone(0)}`
    await commande('Emulation.setDeviceMetricsOverride', { width: taille, height: taille, deviceScaleFactor: 1, mobile: false })
    await commande('Page.navigate', { url: `data:text/html;base64,${Buffer.from(html).toString('base64')}` })
    await pause(400)
    const { data } = await commande('Page.captureScreenshot', { format: 'png' })
    writeFileSync(`public/icone-${taille}.png`, Buffer.from(data, 'base64'))
  }
  await Promise.race([commande('Browser.close'), pause(1500)])
} finally {
  await pause(500)
  programme.kill()
  rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
}
