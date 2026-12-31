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
const PEAU = '#9fe1cb'
const PEAU_OMBRE = '#7fcdb3'
const OREILLE = '#5fb198'
const ENCRE = '#04342c'
const BANDEAU = '#ff9e6b'
const JOUES = '#f9b8a0'
const METAL = '#f2f2f2'
const DISQUE = '#ffcf5c'

const haltere = (x, y) => `
  <rect x="${x - 34}" y="${y - 4}" width="68" height="8" rx="4" fill="${METAL}"/>
  ${[-34, 22].map((d) => `<rect x="${x + d}" y="${y - 20}" width="12" height="40" rx="5" fill="${DISQUE}"/>`).join('')}
  ${[-42, 34].map((d) => `<rect x="${x + d}" y="${y - 13}" width="8" height="26" rx="4" fill="${DISQUE}"/>`).join('')}`

const POSES = {
  // L'haltère en bas, puis en haut : une répétition.
  prete: {
    trompe: 'M120 138 C120 192 128 208 156 208 C182 208 190 192 190 172',
    charge: [190, 166],
    yeux: [96, 144]
      .map((x) => `<circle cx="${x}" cy="118" r="7.5" fill="${ENCRE}"/><circle cx="${x + 2.5}" cy="115" r="2.6" fill="#fff"/>`)
      .join(''),
  },
  fiere: {
    trompe: 'M120 138 C120 206 196 214 200 150 C202 112 194 84 194 52',
    charge: [194, 40],
    yeux: [96, 144]
      .map((x) => `<path d="M${x - 9} 121 q9 -13 18 0" fill="none" stroke="${ENCRE}" stroke-width="5" stroke-linecap="round"/>`)
      .join(''),
  },
}

function mascotte({ trompe, charge, yeux }) {
  const oreille = (x, angle) => `
  <g transform="rotate(${angle} ${x} 116)">
    <ellipse cx="${x}" cy="116" rx="42" ry="52" fill="${PEAU_OMBRE}"/>
    <ellipse cx="${x}" cy="118" rx="26" ry="35" fill="${OREILLE}"/>
  </g>`
  return `
  ${oreille(52, 10)}${oreille(188, -10)}
  <ellipse cx="120" cy="112" rx="62" ry="64" fill="${PEAU}"/>
  <path d="M65 82 Q120 56 175 82 L180 99 Q120 73 60 99 Z" fill="${BANDEAU}"/>
  ${yeux}
  <circle cx="80" cy="137" r="8" fill="${JOUES}"/>
  <circle cx="160" cy="137" r="8" fill="${JOUES}"/>
  <path d="M95 152 q-3 20 8 25 q6 -9 6 -23 z" fill="${METAL}"/>
  <path d="M145 152 q3 20 -8 25 q-6 -9 -6 -23 z" fill="${METAL}"/>
  <path d="${trompe}" fill="none" stroke="${PEAU_OMBRE}" stroke-width="36" stroke-linecap="round"/>
  <path d="${trompe}" fill="none" stroke="${PEAU}" stroke-width="29" stroke-linecap="round"/>
  ${haltere(...charge)}`
}

const svg = (contenu, cadre) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cadre}">${contenu.replace(/\s*\n\s*/g, '')}</svg>\n`
const CADRE = '4 12 232 220'
// Tout tient dans le cercle visible des icônes que certains téléphones découpent en rond.
const icone = (rayon) =>
  svg(`<rect width="512" height="512" rx="${rayon}" fill="${FOND}"/><g transform="translate(48 20) scale(1.72)">${mascotte(POSES.prete)}</g>`, '0 0 512 512')

writeFileSync('src/images/mascotte.svg', svg(mascotte(POSES.prete), CADRE))
writeFileSync('src/images/mascotte-fiere.svg', svg(mascotte(POSES.fiere), CADRE))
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
