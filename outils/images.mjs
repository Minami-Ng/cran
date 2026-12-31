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

const FOND = '#121212'
const PEAU = '#ffb3c1'
const PLIS = '#ef8fa3'
const JOUES = '#ff9d8a'
const BANDEAU = '#ff8f5c'
const MAILLOT = '#2fb48c'
const SHORT = '#24524a'
const DISQUE = '#ffcf5c'
const METAL = '#e9e9e9'
const ENCRE = '#1d2b28'
const BLANC = '#ffffff'

const trait = (d, couleur, epaisseur) =>
  `<path d="${d}" fill="none" stroke="${couleur}" stroke-width="${epaisseur}" stroke-linecap="round" stroke-linejoin="round"/>`
const rond = (x, y, r, couleur) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${couleur}"/>`

const barre = (y) => `
  <rect x="14" y="${y - 3.5}" width="212" height="7" rx="3.5" fill="${METAL}"/>
  ${[17, 209].map((x) => `<rect x="${x + (x < 120 ? 7 : -7)}" y="${y - 26}" width="14" height="52" rx="6" fill="${DISQUE}"/>`).join('')}
  ${[14, 216].map((x) => `<rect x="${x}" y="${y - 17}" width="10" height="34" rx="5" fill="${BANDEAU}"/>`).join('')}`

const BOSSES = [[86, 72, 21], [106, 57, 21], [134, 57, 21], [154, 72, 21], [74, 96, 20], [166, 96, 20], [84, 120, 19], [156, 120, 19], [120, 100, 44]]

/** Un cerveau, avec son bandeau de sport. */
const tete = (content) => `
  ${BOSSES.map(([x, y, r]) => rond(x, y, r, PEAU)).join('')}
  <ellipse cx="120" cy="126" rx="40" ry="17" fill="${PEAU}"/>
  ${trait('M120 40 v18 M92 58 q10 -2 10 9 M148 58 q-10 -2 -10 9 M62 104 q9 -4 12 5 M178 104 q-9 -4 -12 5', PLIS, 4.5)}
  <path d="M65 82 Q120 58 175 82 L180 94.5 Q120 70 60 94.5 Z" fill="${BANDEAU}"/>
  ${[101, 139]
    .map((x) =>
      content
        ? trait(`M${x - 8} 110 q8 -11 16 0`, ENCRE, 4.5)
        : `<ellipse cx="${x}" cy="108" rx="7" ry="8.5" fill="${ENCRE}"/>${rond(x + 2.4, 104.8, 2.8, BLANC)}${rond(x - 2.2, 111, 1.4, BLANC)}`,
    )
    .join('')}
  ${[87, 153].map((x) => `<ellipse cx="${x}" cy="121" rx="7.5" ry="5" fill="${JOUES}"/>`).join('')}
  ${
    content
      ? `<path d="M109 120 q11 3 22 0 q-1 14 -11 14 q-10 0 -11 -14 z" fill="${ENCRE}"/><path d="M114 129.5 q6 -4 12 0 q-2 4.5 -6 4.5 q-4 0 -6 -4.5 z" fill="#ff8a80"/>`
      : trait('M111 122 q9 9 18 0', ENCRE, 4)
  }`

const corps = `
  <rect x="93" y="186" width="21" height="34" rx="9" fill="${PEAU}"/>
  <rect x="126" y="186" width="21" height="34" rx="9" fill="${PEAU}"/>
  <path d="M84 224 q0 -14 15 -14 h9 q7 0 7 8 v6 z" fill="${DISQUE}"/>
  <path d="M156 224 q0 -14 -15 -14 h-9 q-7 0 -7 8 v6 z" fill="${DISQUE}"/>
  <path d="M86 176 h68 l3 26 q0 5 -5 5 h-24 l-8 -10 l-8 10 h-24 q-5 0 -5 -5 z" fill="${SHORT}"/>
  <path d="M88 146 q32 -12 64 0 l4 34 q-36 8 -72 0 z" fill="${MAILLOT}"/>
  ${trait('M109 173 v-17 l11 11 l11 -11 v17', BLANC, 5)}`

const bras = (gauche, droite) => trait(gauche, PEAU, 17) + trait(droite, PEAU, 17)
const poings = (x, y) => rond(x, y, 11.5, PEAU) + rond(240 - x, y, 11.5, PEAU)

// La barre en bas, puis en haut : une répétition.
const PRETE = `${corps}${bras('M93 155 C76 160 68 172 68 188', 'M147 155 C164 160 172 172 172 188')}${tete(false)}${barre(190)}${poings(68, 190)}`
const FIERE = `${bras('M90 156 C62 146 46 98 62 34', 'M150 156 C178 146 194 98 178 34')}${corps}${tete(true)}${barre(32)}${poings(62, 32)}`

const svg = (contenu, cadre) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cadre}">${contenu.replace(/\s*\n\s*/g, '')}</svg>\n`
// La tête seule : en petit, sur l'écran d'accueil, le corps et la barre ne se verraient plus.
const icone = (rayon) =>
  svg(`<rect width="512" height="512" rx="${rayon}" fill="${FOND}"/><g transform="translate(-100 -24) scale(2.97)">${tete(false)}</g>`, '0 0 512 512')

writeFileSync('src/images/mascotte.svg', svg(PRETE, '10 30 220 198'))
writeFileSync('src/images/mascotte-fiere.svg', svg(FIERE, '10 2 220 226'))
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
