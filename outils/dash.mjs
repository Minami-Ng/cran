/**
 * Dash, le lièvre de la fable, dessiné de profil. Un petit squelette : on place les articulations, le reste suit.
 * `node outils/images.mjs` en fait les fichiers de `src/images/` et les icônes.
 */
export const C = {
  bleu: '#2673ff', ombre: '#184dbd', clair: '#dce9ff', rose: '#ff9fb4', vif: '#ff8a3d', vifOmbre: '#d8641c',
  blanc: '#ffffff', encre: '#0f1d3d', gris: '#33415f', piste: '#c8553d',
}
const f = (n) => Math.round(n * 10) / 10
export const trait = (points, couleur, ep) =>
  `<path d="${typeof points === 'string' ? points : 'M' + points.map((p) => p.map(f).join(' ')).join(' L')}" fill="none" stroke="${couleur}" stroke-width="${ep}" stroke-linecap="round" stroke-linejoin="round"/>`
export const forme = (d, couleur, plus = '') => `<path d="${d}" fill="${couleur}"${plus}/>`
export const rond = (x, y, r, couleur) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${couleur}"/>`

/** Membre effilé : large en haut, fin en bas. */
function segment([x1, y1], [x2, y2], r1, r2, couleur) {
  const a = Math.atan2(y2 - y1, x2 - x1), s = Math.sin(a), c = Math.cos(a)
  return forme(
    `M${f(x1 + r1 * s)} ${f(y1 - r1 * c)} L${f(x2 + r2 * s)} ${f(y2 - r2 * c)} A${r2} ${r2} 0 0 1 ${f(x2 - r2 * s)} ${f(y2 + r2 * c)} L${f(x1 - r1 * s)} ${f(y1 + r1 * c)} A${r1} ${r1} 0 0 1 ${f(x1 + r1 * s)} ${f(y1 - r1 * c)} Z`, couleur)
}

/** Chaussure à pointes, talon en (x, y). Angle 0 : à plat, vers la droite. */
const chaussure = ([x, y], angle, loin) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${angle})">
  ${[4, 11, 18].map((d) => forme(`M${d} 8 l2 5 l2 -5 z`, C.blanc)).join('')}
  ${forme('M-7 -5 Q-9 8 -4 9 H24 Q27 2 15 -1 L7 -7 Q0 -9 -7 -5 Z', loin ? C.vifOmbre : C.vif)}
  ${trait('M-5 8.5 H23', C.blanc, 2.6)}</g>`

/** hanche, genou, cheville : cuisse puissante, tibia fin. */
const jambe = ({ genou, cheville, pied }, hanche, loin) => {
  const p = loin ? C.ombre : C.bleu
  return segment(hanche, genou, 13, 7, p) + segment(genou, cheville, 7, 4.5, p) + chaussure(cheville, pied, loin)
}
const bras = ({ coude, main }, epaule, loin) => {
  const p = loin ? C.ombre : C.bleu
  return segment(epaule, coude, 6, 4.5, p) + segment(coude, main, 4.5, 3.8, p) + rond(...main, 6, p)
}

/** Tête de profil, nez vers la droite, centrée en (0, 0). */
export function tete({ yeux = 'ouverts', bouche = 'sourire', oreilles = [-52, -34] }) {
  const oreille = (angle, loin) => `<g transform="translate(-8 -20) rotate(${angle})">
    ${forme('M-8 6 C-17 -22 -13 -56 0 -72 C12 -56 15 -22 8 6 Z', loin ? C.ombre : C.bleu)}
    ${loin ? '' : forme('M-3 -2 C-9 -24 -7 -46 1 -58 C8 -46 9 -24 4 -2 Z', C.rose)}</g>`
  const oeil = {
    ouverts: `<ellipse cx="11" cy="-3" rx="6" ry="8.500" fill="${C.encre}"/>${rond(13.4, -6.4, 2.5, C.blanc)}${rond(9.4, 0.6, 1.2, C.blanc)}`,
    joyeux: trait('M3 -1 q8 -11 15 0', C.encre, 4),
    fermes: trait('M3 -3 q8 7 15 0', C.encre, 4),
    malins: `<ellipse cx="11" cy="-1" rx="6" ry="6.500" fill="${C.encre}"/>${rond(13.4, -3, 2.3, C.blanc)}${trait('M2 -9.500 L19 -6.500', C.encre, 3.6)}`,
  }[yeux]
  const levre = {
    sourire: trait('M20 15 Q25 20 31 15.500', C.encre, 3),
    ouverte: forme('M16 13 Q24 17 32 13 Q31 24 23 24 Q16 23 16 13 Z', C.encre) + forme('M18.500 20 Q23 16.500 29 20 Q27 23.500 23 23.500 Q20 23.500 18.500 20 Z', C.rose),
    calme: trait('M22 16 Q26 18 30 16', C.encre, 3),
  }[bouche]
  return `${oreille(oreilles[0], true)}${oreille(oreilles[1], false)}
    ${forme('M-29 2 C-31 -20 -13 -32 5 -30 C21 -28 28 -16 33 -4 C41 0 42 12 35 18 C26 28 8 30 -6 27 C-20 24 -28 16 -29 2 Z', C.bleu)}
    ${forme('M35 18 C26 27 12 28 5 22 C6 10 18 4 33 -4 C41 0 42 12 35 18 Z', C.clair)}
    ${forme('M-28 -7 C-12 -16 10 -20 25.500 -17 L29.500 -9 C12 -12 -10 -8 -29 2 Z', C.vif)}
    ${forme('M-27 -5 L-44 -9 L-39 -1 L-46 6 L-28 2 Z', C.vif)}
    ${oeil}${forme('M31 -3 Q39 -5 40 1 Q37 6 32 3 Z', C.encre)}${levre}
    <ellipse cx="0" cy="11" rx="6.500" ry="4.200" fill="${C.rose}" opacity="0.9"/>`
}

/**
 * pose : hanche, epaule, tete [x, y, angle], jambes et bras (avant, arriere), options du visage.
 */
export function dash(pose) {
  const { hanche, epaule, tete: [tx, ty, ta] } = pose
  const a = Math.atan2(epaule[1] - hanche[1], epaule[0] - hanche[0])
  const long = Math.hypot(epaule[0] - hanche[0], epaule[1] - hanche[1])
  const deg = f((a * 180) / Math.PI)
  // Le tronc et le dossard sont dessinés à plat, puis tournés.
  const tronc = `<g transform="translate(${hanche.map(f).join(' ')}) rotate(${deg})">
    ${rond(-13, -7, 8, C.clair)}
    ${forme(`M-4 -14 Q${long / 2} -13 ${long} -10 Q${long + 12} -2 ${long + 2} 11 Q${long / 2} 10 -3 14 Q-15 0 -4 -14 Z`, C.bleu)}
    ${forme(`M${long * 0.3} -12.8 Q${long * 0.7} -12.500 ${long + 1} -10 Q${long + 11} -2 ${long + 2} 11 Q${long * 0.6} 10.800 ${long * 0.3} 11.800 Z`, C.vif)}
    <rect x="${f(long * 0.38)}" y="-8" width="${f(long * 0.5)}" height="17" rx="2.500" fill="${C.blanc}"/>
    <g transform="translate(${f(long * 0.63)} 0.500) rotate(90)">${trait('M-3.500 -3.500 Q0 -8 3.500 -4 Q4 -1 -4 5.500 H4.500', C.encre, 2.6)}</g></g>`
  return `${bras(pose.bras[1], epaule, true)}${jambe(pose.jambes[1], hanche, true)}
    ${segment(epaule, [tx - 4, ty + 10], 8, 9, C.bleu)}${tronc}${jambe(pose.jambes[0], hanche, false)}
    ${pose.brasLeve ? bras(pose.bras[0], epaule, false) : ''}<g transform="translate(${tx} ${ty}) rotate(${ta})">${tete(pose)}</g>
    ${pose.brasLeve ? '' : bras(pose.bras[0], epaule, false)}`
}
export const svg = (contenu, cadre) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cadre}">${contenu.replace(/\s*\n\s*/g, '')}</svg>\n`


const sol = (y, couleur = C.gris) => trait(`M10 ${y} H230`, couleur, 4)
const vitesse = (lignes) => lignes.map(([x, y, l]) => trait(`M${x} ${y} h${l}`, C.vif, 3.5)).join('')
const plot = (x, y) => forme(`M${x - 9} ${y} L${x - 3} ${y - 24} H${x + 3} L${x + 9} ${y} Z`, '#ff8a3d') + forme(`M${x - 6.5} ${y - 10} L${x - 4.5} ${y - 17} H${x + 4.5} L${x + 6.5} ${y - 10} Z`, C.blanc) + trait(`M${x - 13} ${y} h26`, '#ff8a3d', 5)
/** Piste d'athlétisme vue de côté. */
const piste = (y) => `<rect x="4" y="${y}" width="232" height="26" rx="6" fill="${C.piste}"/>${[9, 18].map((d) => trait(`M10 ${y + d} H230`, '#f3c9ba', 1.8)).join('')}`
const fanions = (y) => trait(`M6 ${y} Q120 ${y + 22} 234 ${y}`, '#8b93a5', 2) + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
  const x = 22 + i * 28, h = y + 22 * 2 * ((x - 6) / 228) * (1 - (x - 6) / 228)
  return forme(`M${x - 8} ${f(h)} h16 l-8 15 z`, [C.vif, C.bleu, C.blanc][i % 3])
}).join('')
const marche = (x, y, l, chiffre, couleur) => `<rect x="${x}" y="${y}" width="${l}" height="${226 - y}" rx="4" fill="${couleur}"/>${chiffre}`
/** La tortue, bonne deuxième. */
const tortue = (x, y) => `<g transform="translate(${x} ${y})">
  ${rond(24, -17, 8, '#8fd694')}${rond(27, -19, 1.7, C.encre)}${trait('M26 -13.5 q3 1.500 5 0', C.encre, 1.6)}${trait('M17 -21.500 q7 -3 14 -1', C.vif, 3)}
  ${segment([12, -8], [20, -14], 5, 5, '#8fd694')}${[-9, 11].map((d) => segment([d, -7], [d, -2.5], 4, 4, '#8fd694')).join('')}
  ${forme('M-18 -6 Q-17 -27 2 -27 Q19 -26 20 -6 Z', '#3f9b57')}${trait('M-7 -7 L-3 -17 L7 -17 L11 -7 M-3 -17 L-6 -24 M7 -17 L9 -24', '#2f7a43', 2)}</g>`

const COURSE = {
  hanche: [98, 142], epaule: [124, 102], tete: [148, 72, -4], yeux: 'malins', oreilles: [-78, -62],
  jambes: [{ genou: [138, 142], cheville: [128, 180], pied: 12 }, { genou: [80, 178], cheville: [42, 172], pied: 78 }],
  bras: [{ coude: [97, 114], main: [82, 92] }, { coude: [146, 122], main: [166, 106] }],
}
export const SCENES = {
  echauffement: () => sol(224) + plot(34, 222) + plot(206, 222) + dash({
    hanche: [110, 147], epaule: [116, 101], tete: [130, 67, 0], yeux: 'ouverts', oreilles: [-62, -42],
    jambes: [{ genou: [148, 135], cheville: [146, 171], pied: 4 }, { genou: [108, 179], cheville: [106, 213], pied: 0 }],
    bras: [{ coude: [92, 118], main: [82, 98] }, { coude: [138, 118], main: [150, 98] }],
  }),
  piste: () => piste(202) + vitesse([[8, 92, 34], [2, 118, 44], [14, 144, 26]]) + `<g transform="translate(8 8)">${dash(COURSE)}</g>`,
  competition: () => fanions(8) + piste(202) + `<rect x="203" y="52" width="6" height="152" rx="3" fill="#8b93a5"/>` +
    `<g transform="translate(-6 8)">${dash({ ...COURSE, yeux: 'joyeux', bouche: 'ouverte', brasLeve: true, bras: [{ coude: [96, 86], main: [74, 62] }, { coude: [152, 112], main: [180, 100] }] })}</g>` +
    trait('M206 116 C186 118 158 112 146 126 C128 144 96 130 70 140 C52 146 40 138 22 146', C.blanc, 6),
  podium: () => marche(16, 200, 68, trait('M44 208 q6 -7 10 0 q1 4 -10 12 h11', C.encre, 3.6), '#aeb8cc') +
    marche(156, 206, 68, trait('M184 211 q9 -4 10 1.500 q0 3 -5 3 q7 0 6 4 q-2 5 -11 2', C.encre, 3.2), '#c98f5a') +
    marche(80, 184, 80, trait('M113 197 l8 -6 v26', C.encre, 5), C.vif) + tortue(44, 200) +
    `<g transform="translate(6 -14)">${dash({
      hanche: [114, 134], epaule: [117, 90], tete: [128, 56, -4], yeux: 'joyeux', bouche: 'ouverte', oreilles: [-58, -38], brasLeve: true,
      jambes: [{ genou: [124, 160], cheville: [120, 189], pied: 0 }, { genou: [108, 160], cheville: [98, 189], pied: 0 }],
      bras: [{ coude: [90, 74], main: [78, 42] }, { coude: [160, 98], main: [182, 74] }],
    })}${trait('M108 93 L122 112 L128 91', '#ff5a5f', 3.5)}${rond(122, 117, 8.5, '#ffc53d')}${rond(122, 117, 5, '#ffe08a')}</g>`,
  bond: () => sol(224) + vitesse([[20, 96, 26], [8, 120, 32], [24, 206, 20]]) + `<ellipse cx="112" cy="222" rx="46" ry="4" fill="#000" opacity="0.45"/><g transform="translate(6 -2)">${dash({
    hanche: [98, 128], epaule: [130, 96], tete: [158, 72, -10], yeux: 'joyeux', bouche: 'ouverte', oreilles: [-86, -70],
    jambes: [{ genou: [138, 122], cheville: [172, 146], pied: -14 }, { genou: [66, 152], cheville: [28, 158], pied: 62 }],
    bras: [{ coude: [150, 118], main: [180, 112] }, { coude: [106, 88], main: [84, 100] }],
  })}</g>`,
  etirement: () => `<rect x="20" y="216" width="200" height="9" rx="4.500" fill="${C.gris}"/>` + dash({
    hanche: [66, 198], epaule: [96, 160], tete: [120, 130, 6], yeux: 'fermes', oreilles: [-84, -66],
    jambes: [{ genou: [118, 200], cheville: [168, 203], pied: -82 }, { genou: [112, 198], cheville: [160, 201], pied: -78 }],
    bras: [{ coude: [132, 176], main: [164, 184] }, { coude: [136, 172], main: [170, 180] }],
  }),
  repos: () => `<rect x="10" y="214" width="220" height="10" rx="5" fill="${C.gris}"/><rect x="142" y="190" width="70" height="25" rx="12.500" fill="${C.blanc}"/><rect x="142" y="190" width="70" height="25" rx="12.500" fill="${C.bleu}" opacity="0.18"/>` + dash({
    hanche: [72, 198], epaule: [122, 196], tete: [158, 176, 12], yeux: 'fermes', bouche: 'calme', oreilles: [-96, -76],
    jambes: [{ genou: [106, 176], cheville: [70, 206], pied: 6 }, { genou: [100, 186], cheville: [50, 204], pied: 6 }],
    bras: [{ coude: [140, 206], main: [164, 206] }, { coude: [140, 206], main: [168, 206] }],
  }) + [[196, 134, 9], [212, 112, 12], [204, 82, 15]].map(([x, y, c]) => trait(`M${x} ${y} h${c} l-${c} ${c} h${c}`, C.vif, 3.2)).join(''),
}
/** Cadre de chaque scène : au plus près du dessin. */
export const CADRES = {
  echauffement: '10 -16 220 246', piste: '0 14 240 216', competition: '0 4 240 226', podium: '10 -34 220 262',
  bond: '4 16 236 212', etirement: '16 50 208 178', repos: '6 74 228 152',
}
/**
 * L'icône : le visage de Dash, de face et en gros plan. Il touche les quatre bords, pour rester lisible en tout petit
 * sur l'écran d'accueil. `rayon` arrondit les coins ; sur un téléphone, c'est lui qui les arrondit.
 */
export function icone(rayon) {
  // On dessine le côté gauche, puis son reflet.
  const deuxFois = (cote) => `${cote}<g transform="translate(512 0) scale(-1 1)">${cote}</g>`
  const oreille = `<g transform="translate(150 196) rotate(-13)">
    ${forme('M-74 30 C-98 -60 -84 -190 0 -290 C84 -190 98 -60 74 30 Z', C.bleu)}
    ${forme('M-40 10 C-56 -70 -46 -160 0 -226 C46 -160 56 -70 40 10 Z', C.rose)}</g>`
  const oeil = `<ellipse cx="152" cy="306" rx="78" ry="86" fill="${C.blanc}"/>
    <ellipse cx="172" cy="312" rx="44" ry="57" fill="${C.encre}"/>${rond(190, 286, 18, C.blanc)}${rond(156, 338, 8, C.blanc)}`
  // La paupière penche vers le nez : un regard décidé, sans être méchant.
  const paupiere = forme('M50 190 H256 V270 Q160 244 60 238 Z', C.bleu)
  const joue = `<ellipse cx="44" cy="414" rx="38" ry="24" fill="${C.rose}"/>`
  const bandeau = forme('M-10 190 Q256 92 522 190 V262 Q256 168 -10 262 Z', C.vif) + forme('M-10 249 Q256 155 522 249 V262 Q256 168 -10 262 Z', C.vifOmbre)
  const museau = forme('M256 384 C338 384 398 420 398 476 C398 510 370 540 256 540 C142 540 114 510 114 476 C114 420 174 384 256 384 Z', C.clair)
  const dents = `<path d="M230 452 h52 v30 q0 12 -12 12 h-28 q-12 0 -12 -12 z" fill="${C.blanc}" stroke="${C.encre}" stroke-width="9" stroke-linejoin="round"/>${trait('M256 456 V490', C.encre, 7)}`
  const nez = forme('M212 384 Q256 362 300 384 Q306 408 256 432 Q206 408 212 384 Z', C.encre)
  return svg(`<clipPath id="bord"><rect width="512" height="512" rx="${rayon}"/></clipPath><g clip-path="url(#bord)">
    <rect width="512" height="512" fill="${C.ombre}"/>${deuxFois(oreille)}<ellipse cx="256" cy="372" rx="318" ry="252" fill="${C.bleu}"/>
    ${deuxFois(oeil)}${deuxFois(paupiere)}${deuxFois(joue)}${bandeau}${museau}${dents}${nez}
    ${trait('M256 428 V450 M182 436 Q206 462 256 450 Q306 462 330 436', C.encre, 14)}</g>`, '0 0 512 512')
}
