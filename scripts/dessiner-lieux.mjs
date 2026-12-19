// Dessine les lieux des 8 nouvelles ouvertures, dans le style du kit (formes plates, ombres en deux tons,
// ciel en dégradé, aucun contour). Écrit src/art/lieu-<id>.svg et les zones de leurs cartes dans
// src/art/cartes-lieux.json. Usage : node scripts/dessiner-lieux.mjs
import { writeFileSync } from 'node:fs'

const r1 = (n) => Math.round(n * 10) / 10
const W = 400

/** Ciel en dégradé vertical. */
const sky = (id, stops) =>
  `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops
    .map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`)
    .join('')}</linearGradient></defs><rect x="0" y="0" width="400" height="340" fill="url(#${id})"/>`

/** Colline douce : une suite de bosses, fermée vers le bas. */
function hills(y, amp, n, fill, phase = 0) {
  const step = (W + 40) / n
  let d = `M-20 ${y}`
  for (let i = 0; i < n; i++) {
    const x = -20 + i * step
    const up = (i + phase) % 2 ? amp : -amp
    d += ` Q${r1(x + step / 2)} ${r1(y + up)} ${r1(x + step)} ${y}`
  }
  return `<path d="${d} V350 H-20Z" fill="${fill}"/>`
}

/** Montagne à deux faces (lumière à gauche, ombre à droite), avec neige au sommet si demandé. */
function mountain(x, base, w, h, light, shade, snow) {
  const top = base - h
  let s = `<path d="M${x - w / 2} ${base} L${x} ${top} L${x + w / 2} ${base}Z" fill="${light}"/>`
  s += `<path d="M${x} ${top} L${x + w / 2} ${base} H${x + w * 0.08}Z" fill="${shade}"/>`
  if (snow) {
    const k = 0.32
    const sx = (w / 2) * k
    const sy = top + h * k
    s += `<path d="M${r1(x - sx)} ${r1(sy)} L${x} ${top} L${r1(x + sx)} ${r1(sy)} L${r1(x + sx * 0.4)} ${r1(sy - 6)} L${r1(x)} ${r1(sy + 4)} L${r1(x - sx * 0.45)} ${r1(sy - 5)}Z" fill="${snow[0]}"/>`
    s += `<path d="M${x} ${top} L${r1(x + sx)} ${r1(sy)} L${r1(x + sx * 0.4)} ${r1(sy - 6)} L${r1(x + 2)} ${r1(sy - 2)}Z" fill="${snow[1]}"/>`
  }
  return s
}

/** Sapin en trois étages, face claire et face sombre. */
function pine(x, base, h, light, shade, snow) {
  let s = `<rect x="${r1(x - h * 0.04)}" y="${r1(base - h * 0.14)}" width="${r1(h * 0.08)}" height="${r1(h * 0.14)}" fill="${shade}"/>`
  for (let i = 0; i < 3; i++) {
    const tb = base - h * 0.12 - i * h * 0.26
    const tw = h * (0.42 - i * 0.1)
    const tt = tb - h * 0.42
    s += `<path d="M${r1(x - tw)} ${r1(tb)} L${x} ${r1(tt)} L${r1(x + tw)} ${r1(tb)}Z" fill="${light}"/>`
    s += `<path d="M${x} ${r1(tt)} L${r1(x + tw)} ${r1(tb)} H${x}Z" fill="${shade}"/>`
    if (snow) s += `<path d="M${r1(x - tw * 0.45)} ${r1(tt + h * 0.19)} L${x} ${r1(tt)} L${r1(x + tw * 0.45)} ${r1(tt + h * 0.19)} Q${x} ${r1(tt + h * 0.13)} ${r1(x - tw * 0.45)} ${r1(tt + h * 0.19)}Z" fill="${snow}"/>`
  }
  return s
}

/** Arbre rond (feuillu) : boule claire, demi-boule sombre, tronc. */
function roundTree(x, base, rr, light, shade, trunk) {
  return (
    `<rect x="${r1(x - rr * 0.12)}" y="${r1(base - rr * 0.9)}" width="${r1(rr * 0.24)}" height="${r1(rr * 0.9)}" fill="${trunk}"/>` +
    `<circle cx="${x}" cy="${r1(base - rr * 1.6)}" r="${rr}" fill="${light}"/>` +
    `<path d="M${x} ${r1(base - rr * 2.6)} A${rr} ${rr} 0 0 1 ${x} ${r1(base - rr * 0.6)} Q${r1(x + rr * 0.5)} ${r1(base - rr * 1.6)} ${x} ${r1(base - rr * 2.6)}Z" fill="${shade}"/>`
  )
}

/** Petites étoiles ou flocons, positions fixes pour un dessin stable. */
const dots = (pts, fill, rr = 1.4) => pts.map(([x, y, k = 1]) => `<circle cx="${x}" cy="${y}" r="${r1(rr * k)}" fill="${fill}"/>`).join('')

/** Bâtiment à créneaux : corps clair, côté sombre, créneaux. */
function keep(x, y, w, h, light, shade, top) {
  let s = `<rect x="${x}" y="${y}" width="${r1(w * 0.62)}" height="${h}" fill="${light}"/><rect x="${r1(x + w * 0.62)}" y="${y}" width="${r1(w * 0.38)}" height="${h}" fill="${shade}"/>`
  const n = Math.max(3, Math.round(w / 9))
  const cw = w / (n * 2 - 1)
  for (let i = 0; i < n; i++) s += `<rect x="${r1(x + i * cw * 2)}" y="${r1(y - cw)}" width="${r1(cw)}" height="${r1(cw)}" fill="${i * cw * 2 >= w * 0.62 ? shade : top ?? light}"/>`
  return s
}

const win = (x, y, w, h, fill) => `<path d="M${x} ${y + h} V${r1(y + w / 2)} A${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${x + w} ${r1(y + w / 2)} V${y + h}Z" fill="${fill}"/>`

/** Fanion triangulaire sur un mât. */
const banner = (x, y, h, pole, flag, dir = 1) =>
  `<rect x="${x - 1.2}" y="${y}" width="2.4" height="${h}" fill="${pole}"/><path d="M${x} ${y + 1} L${x + 22 * dir} ${y + 7} L${x} ${y + 13}Z" fill="${flag}"/>`

// ---------------------------------------------------------------------------------------------
const places = {}

places['caro-kann'] = {
  title: 'Caro-Kann Defense : citadelle dans la montagne enneigée',
  art:
    sky('c-ciel', [[0, '#1c2f5e'], [0.55, '#5b7fc0'], [1, '#c9daf2']]) +
    dots([[30, 30], [92, 18, 0.8], [150, 46, 0.9], [228, 20], [300, 40, 0.8], [360, 16], [384, 70, 0.7]], '#eef4ff', 1.3) +
    mountain(70, 220, 240, 150, '#7f97c9', '#5a70a6', ['#f3f7ff', '#c9d6f0']) +
    mountain(330, 220, 260, 176, '#8aa1d1', '#6078af', ['#f8faff', '#cdd9f1']) +
    mountain(200, 226, 230, 128, '#6f88bd', '#4f6599', ['#eef3ff', '#c3d0ec']) +
    hills(232, 8, 4, '#dfe8f7') +
    // citadelle
    keep(150, 176, 100, 54, '#b8bfd6', '#8c93b3') +
    keep(132, 150, 34, 82, '#c7cde0', '#969db9') +
    keep(234, 150, 34, 82, '#c7cde0', '#969db9') +
    `<path d="M128 150 L149 120 L170 150Z" fill="#c2185b"/><path d="M149 120 L170 150 H149Z" fill="#8d1145"/>` +
    `<path d="M230 150 L251 120 L272 150Z" fill="#c2185b"/><path d="M251 120 L272 150 H251Z" fill="#8d1145"/>` +
    `<path d="M128 150 L149 120 L156 130 L149 128 L141 136Z" fill="#f3f7ff"/><path d="M230 150 L251 120 L258 130 L251 128 L243 136Z" fill="#f3f7ff"/>` +
    win(190, 196, 20, 34, '#3b4a7a') +
    win(143, 168, 9, 14, '#ffd98a') + win(245, 168, 9, 14, '#ffd98a') + win(167, 190, 8, 12, '#ffd98a') + win(222, 190, 8, 12, '#ffd98a') +
    `<rect x="132" y="146" width="36" height="6" fill="#e9eefb"/><rect x="234" y="146" width="36" height="6" fill="#e9eefb"/><rect x="148" y="172" width="104" height="5" fill="#e9eefb"/>` +
    banner(149, 100, 22, '#3b4a7a', '#ffd98a') +
    hills(252, 10, 5, '#eef3fb', 1) +
    pine(40, 270, 66, '#2f5d73', '#22475a', '#f3f7ff') +
    pine(76, 280, 48, '#38697f', '#284f63', '#f3f7ff') +
    pine(352, 272, 70, '#2f5d73', '#22475a', '#f3f7ff') +
    pine(316, 284, 44, '#38697f', '#284f63', '#f3f7ff') +
    hills(290, 12, 4, '#f7faff') +
    hills(304, 9, 5, '#d5e0f2', 1) +
    `<path d="M-10 318 C70 304 150 312 210 314 C280 316 340 304 410 310 V350 H-10Z" fill="#b9c8e6"/>` +
    dots([[24, 120], [60, 190, 0.8], [118, 92], [178, 70, 0.7], [260, 98], [302, 150, 0.8], [374, 118], [214, 258, 0.9], [130, 280, 0.7], [280, 270]], '#ffffff', 2),
  zones: [
    { background: '#27406e', subtitle: 'Les remparts de la citadelle' },
    { background: '#3a5a8c', subtitle: 'Les cols enneigés' },
    { background: '#1f2f55', subtitle: 'Les sommets' },
  ],
  decor: 'snow',
}

places['open-games'] = {
  title: '1...e5 (Open Games) : plaine de tournoi au printemps',
  art:
    sky('o-ciel', [[0, '#5fb2e6'], [0.7, '#bfe3f2'], [1, '#f6f1c9']]) +
    `<path d="M40 70 q14 -18 34 -6 q16 -14 32 4 q20 -2 18 14 H36 q-8 -6 4 -12Z" fill="#ffffff" opacity="0.9"/>` +
    `<path d="M262 46 q12 -15 28 -5 q14 -12 28 3 q18 -2 15 12 H258 q-7 -5 4 -10Z" fill="#ffffff" opacity="0.85"/>` +
    hills(196, 16, 3, '#9ccf6a') +
    hills(214, 12, 4, '#7bbb52', 1) +
    // tentes
    [[120, 214, 72, '#c2185b', '#8d1145', '#fff3e0'], [268, 210, 80, '#2d5fb4', '#1e4588', '#ffd98a'], [196, 222, 58, '#e2aa50', '#b8822e', '#fff3e0']]
      .map(([x, b, w, a, sh, st]) => {
        const h = w * 0.78
        let s = `<path d="M${x - w / 2} ${b} L${x} ${b - h} L${x + w / 2} ${b}Z" fill="${a}"/>`
        for (let i = 1; i < 4; i += 2) s += `<path d="M${r1(x - w / 2 + (w / 4) * i)} ${b} L${x} ${r1(b - h)} L${r1(x - w / 2 + (w / 4) * (i + 1))} ${b}Z" fill="${st}"/>`
        s += `<path d="M${x} ${r1(b - h)} L${x + w / 2} ${b} H${x}Z" fill="${sh}" opacity="0.55"/>`
        s += `<path d="M${r1(x - w * 0.1)} ${b} L${x} ${r1(b - h * 0.42)} L${r1(x + w * 0.1)} ${b}Z" fill="#3b3128"/>`
        s += banner(x, r1(b - h - 22), 24, '#6b4a2a', a === '#e2aa50' ? '#c2185b' : '#ffd98a')
        return s
      })
      .join('') +
    hills(240, 10, 5, '#5fa843') +
    // fleurs
    dots([[30, 252], [64, 262], [102, 248], [150, 268], [232, 258], [300, 250], [340, 264], [376, 254], [190, 276], [260, 280]], '#ffe27a', 3) +
    dots([[44, 270], [84, 248], [128, 276], [212, 266], [282, 270], [356, 278], [170, 254]], '#f48fb1', 3) +
    hills(286, 12, 4, '#4b9238', 1) +
    `<path d="M-10 312 C80 296 160 306 220 308 C290 310 340 298 410 304 V350 H-10Z" fill="#3a7a2d"/>`,
  zones: [
    { background: '#3d7a35', subtitle: 'Les tentes des chevaliers' },
    { background: '#2f6a46', subtitle: 'La lice et les bannières' },
    { background: '#28552f', subtitle: 'Les prés' },
  ],
  decor: 'flowers',
}

places['queens-gambit-declined'] = {
  title: "Queen's Gambit Declined : château fort au bord d'une rivière, en automne",
  art:
    sky('g-ciel', [[0, '#e46b3c'], [0.6, '#f6b26b'], [1, '#fde3b0']]) +
    `<circle cx="318" cy="96" r="34" fill="#ffe9b8"/><circle cx="318" cy="96" r="50" fill="#ffe9b8" opacity="0.2"/>` +
    hills(190, 14, 3, '#c9763f') +
    hills(206, 10, 4, '#a85a2a', 1) +
    // château
    keep(158, 132, 84, 86, '#d9c2a5', '#a98d6c') +
    keep(126, 158, 40, 64, '#e3cfb5', '#b09474') +
    keep(234, 158, 40, 64, '#e3cfb5', '#b09474') +
    `<path d="M152 132 L200 92 L248 132Z" fill="#7a2f22"/><path d="M200 92 L248 132 H200Z" fill="#561f17"/>` +
    win(190, 182, 20, 36, '#3b2a20') + win(170, 146, 9, 15, '#ffd98a') + win(214, 146, 9, 15, '#ffd98a') + win(137, 176, 8, 13, '#ffd98a') + win(251, 176, 8, 13, '#ffd98a') +
    banner(200, 66, 26, '#3b2a20', '#2d5fb4') +
    // arbres d'automne
    roundTree(60, 228, 22, '#e2702a', '#b8501a', '#5a3820') +
    roundTree(98, 236, 16, '#f2a33a', '#c97c1c', '#5a3820') +
    roundTree(328, 230, 24, '#c9452a', '#9a2f1c', '#5a3820') +
    roundTree(366, 238, 15, '#f2a33a', '#c97c1c', '#5a3820') +
    hills(236, 8, 5, '#8c4a24') +
    // rivière
    `<path d="M-10 262 C80 250 150 258 210 256 C280 254 340 246 410 252 V300 H-10Z" fill="#3f7fa8"/>` +
    `<path d="M-10 270 C80 260 150 266 210 264 C280 262 340 256 410 260 V300 H-10Z" fill="#2d6a92"/>` +
    `<path d="M60 274h40M180 282h56M300 272h44M120 290h30" stroke="#9fd0ea" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M-10 300 C70 290 150 298 220 300 C290 302 340 292 410 296 V350 H-10Z" fill="#7a3f1f"/>` +
    dots([[40, 312], [92, 318], [160, 310], [236, 316], [300, 310], [366, 318]], '#f2a33a', 3) +
    dots([[66, 322], [130, 324], [270, 322], [338, 326]], '#e2702a', 3),
  zones: [
    { background: '#8a3b1f', subtitle: 'La cour du château' },
    { background: '#6e3a24', subtitle: 'Les bois roux' },
    { background: '#2d5a78', subtitle: 'La rivière' },
  ],
  decor: 'leaves',
}

places['nimzo-indian'] = {
  title: 'Nimzo-Indian Defense : forêt au crépuscule, où se cache un renard',
  art:
    sky('n-ciel', [[0, '#2a1f5c'], [0.55, '#8a4a8a'], [1, '#f19a6a']]) +
    dots([[34, 24], [96, 40, 0.8], [170, 18], [244, 34, 0.7], [312, 20], [372, 44, 0.9]], '#ffe9d0', 1.3) +
    `<circle cx="280" cy="150" r="30" fill="#ffc98a"/><circle cx="280" cy="150" r="46" fill="#ffc98a" opacity="0.2"/>` +
    [20, 64, 108, 152, 196, 240, 284, 328, 372].map((x, i) => pine(x, 214, 84 + (i % 3) * 18, '#5a3a78', '#4a2f66')).join('') +
    hills(212, 6, 5, '#4a2f66') +
    [0, 46, 92, 300, 346, 392].map((x, i) => pine(x, 256, 110 + (i % 2) * 20, '#33244f', '#271b3e')).join('') +
    hills(250, 8, 4, '#33244f', 1) +
    // renard assis
    `<g transform="translate(200 270)">` +
    `<path d="M24 -2 C56 -6 64 -36 44 -46 C56 -30 44 -14 22 -12Z" fill="#e8762e"/>` +
    `<path d="M44 -46 C52 -40 54 -32 50 -26 C46 -34 44 -40 38 -42Z" fill="#fff3e0"/>` +
    `<path d="M-14 0 C-18 -26 -12 -44 0 -50 C12 -44 18 -26 14 0Z" fill="#e8762e"/>` +
    `<path d="M0 -50 C12 -44 18 -26 14 0 H4 C8 -20 6 -38 0 -50Z" fill="#c45a1c"/>` +
    `<path d="M-6 -30 C-6 -14 6 -14 6 -30 C3 -24 -3 -24 -6 -30Z" fill="#fff3e0"/>` +
    `<path d="M-14 -50 L-12 -74 L-2 -60Z" fill="#e8762e"/><path d="M14 -50 L12 -74 L2 -60Z" fill="#c45a1c"/>` +
    `<path d="M-11 -54 L-10 -68 L-5 -60Z" fill="#3b2128"/><path d="M11 -54 L10 -68 L5 -60Z" fill="#3b2128"/>` +
    `<path d="M-16 -52 C-16 -64 16 -64 16 -52 L4 -38 H-4Z" fill="#e8762e"/>` +
    `<path d="M0 -62 C10 -62 16 -58 16 -52 L4 -38 H0Z" fill="#c45a1c"/>` +
    `<path d="M-12 -50 L-4 -38 H4 L12 -50 C6 -46 -6 -46 -12 -50Z" fill="#fff3e0"/>` +
    `<circle cx="-6" cy="-52" r="2.2" fill="#3b2128"/><circle cx="6" cy="-52" r="2.2" fill="#3b2128"/><circle cx="0" cy="-39" r="2" fill="#3b2128"/>` +
    `<path d="M-10 0 h7 M3 0 h7" stroke="#3b2128" stroke-width="3" stroke-linecap="round"/>` +
    `</g>` +
    hills(276, 10, 5, '#241a38') +
    [24, 70, 330, 376].map((x, i) => pine(x, 300, 92 + (i % 2) * 16, '#1d1530', '#150f24')).join('') +
    `<path d="M-10 306 C70 294 150 302 220 304 C290 306 340 296 410 300 V350 H-10Z" fill="#1a1229"/>` +
    dots([[120, 236], [262, 230, 0.8], [84, 290, 0.9], [330, 282]], '#ffe27a', 2),
  zones: [
    { background: '#3e2a66', subtitle: "L'orée du bois" },
    { background: '#2e3f56', subtitle: 'Les sentiers du renard' },
    { background: '#2a1d40', subtitle: 'Les fourrés' },
  ],
  decor: 'pines',
}

/** Tour à bulbe : corps, tambour, bulbe avec neige, croix. */
function dome(x, base, w, h, body, bodyShade, bulb, bulbShade) {
  const bw = w * 1.25
  const top = base - h
  let s = `<rect x="${r1(x - w / 2)}" y="${r1(top + bw * 0.9)}" width="${r1(w * 0.6)}" height="${r1(h - bw * 0.9)}" fill="${body}"/>`
  s += `<rect x="${r1(x + w * 0.1)}" y="${r1(top + bw * 0.9)}" width="${r1(w * 0.4)}" height="${r1(h - bw * 0.9)}" fill="${bodyShade}"/>`
  s += `<path d="M${r1(x - bw / 2)} ${r1(top + bw * 0.9)} C${r1(x - bw / 2)} ${r1(top + bw * 0.4)} ${r1(x - bw * 0.1)} ${r1(top + bw * 0.3)} ${x} ${r1(top)} C${r1(x + bw * 0.1)} ${r1(top + bw * 0.3)} ${r1(x + bw / 2)} ${r1(top + bw * 0.4)} ${r1(x + bw / 2)} ${r1(top + bw * 0.9)}Z" fill="${bulb}"/>`
  s += `<path d="M${x} ${r1(top)} C${r1(x + bw * 0.1)} ${r1(top + bw * 0.3)} ${r1(x + bw / 2)} ${r1(top + bw * 0.4)} ${r1(x + bw / 2)} ${r1(top + bw * 0.9)} H${r1(x + bw * 0.08)}Z" fill="${bulbShade}"/>`
  s += `<path d="M${r1(x - bw * 0.36)} ${r1(top + bw * 0.5)} C${r1(x - bw * 0.2)} ${r1(top + bw * 0.24)} ${x} ${r1(top + bw * 0.12)} ${x} ${r1(top + bw * 0.02)} C${r1(x + bw * 0.1)} ${r1(top + bw * 0.2)} ${r1(x + bw * 0.3)} ${r1(top + bw * 0.3)} ${r1(x + bw * 0.36)} ${r1(top + bw * 0.5)} C${r1(x + bw * 0.1)} ${r1(top + bw * 0.42)} ${r1(x - bw * 0.1)} ${r1(top + bw * 0.42)} ${r1(x - bw * 0.36)} ${r1(top + bw * 0.5)}Z" fill="#f8faff"/>`
  s += `<rect x="${r1(x - 1.2)}" y="${r1(top - 14)}" width="2.4" height="14" fill="#ffd98a"/><rect x="${r1(x - 5)}" y="${r1(top - 10)}" width="10" height="2.4" fill="#ffd98a"/>`
  s += win(r1(x - w * 0.16), r1(base - h * 0.42), r1(w * 0.32), r1(h * 0.18), '#ffd98a')
  return s
}

places['semi-slav'] = {
  title: 'Semi-Slav Defense : ville aux toits en bulbe sous la neige',
  art:
    sky('v-ciel', [[0, '#1b2350'], [0.6, '#4a5aa8'], [1, '#a9b6e6']]) +
    dots([[26, 22], [88, 50, 0.8], [146, 20], [210, 44, 0.7], [276, 18], [338, 40], [384, 22, 0.8]], '#fff6da', 1.3) +
    hills(206, 10, 3, '#8a98cf') +
    dome(96, 226, 30, 100, '#e8d9c0', '#bfae92', '#2f8a5a', '#1f6a43') +
    dome(304, 226, 30, 108, '#e8d9c0', '#bfae92', '#2d5fb4', '#1e4588') +
    dome(200, 226, 52, 150, '#f1e4cc', '#c9b89a', '#c2185b', '#8d1145') +
    dome(150, 230, 26, 84, '#e8d9c0', '#bfae92', '#e2aa50', '#b8822e') +
    dome(252, 230, 26, 88, '#e8d9c0', '#bfae92', '#2f8a5a', '#1f6a43') +
    // maisons basses
    [[30, 240, 46], [62, 246, 34], [340, 240, 48], [374, 246, 34]]
      .map(([x, b, w]) => `<rect x="${x - w / 2}" y="${b - w * 0.6}" width="${w}" height="${w * 0.6}" fill="#c97b5a"/><rect x="${x + w * 0.12}" y="${b - w * 0.6}" width="${w * 0.38}" height="${w * 0.6}" fill="#a35a40"/><path d="M${x - w / 2 - 4} ${b - w * 0.6} L${x} ${b - w * 1.05} L${x + w / 2 + 4} ${b - w * 0.6}Z" fill="#f8faff"/>` + win(x - 5, b - w * 0.42, 10, 14, '#ffd98a'))
      .join('') +
    hills(246, 8, 5, '#eef2ff') +
    hills(272, 10, 4, '#dde4fa', 1) +
    pine(46, 296, 60, '#2f5d73', '#22475a', '#f8faff') +
    pine(356, 298, 64, '#2f5d73', '#22475a', '#f8faff') +
    `<path d="M-10 306 C70 294 150 302 220 304 C290 306 340 296 410 300 V350 H-10Z" fill="#c4cdf0"/>` +
    dots([[20, 110], [64, 170, 0.8], [130, 80], [176, 140, 0.7], [240, 96], [280, 168, 0.8], [350, 120], [388, 180, 0.7], [116, 262], [292, 280, 0.8]], '#ffffff', 2),
  zones: [
    { background: '#2c3a72', subtitle: 'La place sous la neige' },
    { background: '#7a2f45', subtitle: 'Les rues aux bulbes' },
    { background: '#222c5a', subtitle: 'Les toits' },
  ],
  decor: 'snow',
}

places.grunfeld = {
  title: 'Grünfeld Defense : vallée alpine très verte, avec un lac',
  art:
    sky('a-ciel', [[0, '#3f8fd8'], [0.7, '#a9d8f2'], [1, '#e8f6ea']]) +
    `<path d="M300 56 q12 -15 28 -5 q14 -12 28 3 q18 -2 15 12 H296 q-7 -5 4 -10Z" fill="#ffffff" opacity="0.9"/>` +
    mountain(90, 200, 260, 160, '#8aa0b8', '#66809c', ['#ffffff', '#d4e2ee']) +
    mountain(300, 200, 300, 186, '#94aac2', '#6d87a4', ['#ffffff', '#d8e5f0']) +
    hills(196, 18, 3, '#5fb04a') +
    hills(214, 12, 4, '#4a9a3a', 1) +
    // chalet
    `<rect x="276" y="186" width="44" height="30" fill="#b0703c"/><rect x="302" y="186" width="18" height="30" fill="#8a5428"/>` +
    `<path d="M268 188 L298 164 L328 188Z" fill="#7a3f22"/><path d="M298 164 L328 188 H298Z" fill="#5a2c16"/>` +
    win(284, 196, 9, 12, '#ffd98a') + win(306, 196, 8, 12, '#ffd98a') +
    pine(70, 236, 56, '#2f7a4a', '#225e38') + pine(104, 240, 42, '#358852', '#276a3e') + pine(350, 236, 58, '#2f7a4a', '#225e38') +
    // lac
    `<path d="M40 252 C100 236 300 236 360 252 C330 272 70 272 40 252Z" fill="#3fb3c4"/>` +
    `<path d="M58 254 C120 244 280 244 342 254 C310 266 90 266 58 254Z" fill="#2a95ab"/>` +
    `<path d="M100 252h36M200 256h50M290 252h24" stroke="#bdf0f4" stroke-width="3" stroke-linecap="round"/>` +
    hills(282, 10, 5, '#5cae46') +
    dots([[30, 292], [80, 300], [150, 290], [230, 298], [300, 292], [370, 300]], '#ffffff', 2.6) +
    dots([[54, 304], [120, 300], [270, 304], [340, 306]], '#ffe27a', 2.6) +
    `<path d="M-10 312 C80 300 160 308 220 310 C290 312 340 302 410 306 V350 H-10Z" fill="#3f8f34"/>`,
  zones: [
    { background: '#2f7a46', subtitle: 'Les alpages' },
    { background: '#1f6b78', subtitle: 'Les rives du lac' },
    { background: '#285a3a', subtitle: 'Les sommets' },
  ],
  decor: 'meadow',
}

/** Moulin à vent : tour blanche, toit, ailes en croix. */
function windmill(x, base, h) {
  const w = h * 0.36
  const top = base - h
  let s = `<path d="M${r1(x - w / 2)} ${base} L${r1(x - w * 0.34)} ${r1(top)} H${r1(x + w * 0.34)} L${r1(x + w / 2)} ${base}Z" fill="#fff6ea"/>`
  s += `<path d="M${x} ${r1(top)} H${r1(x + w * 0.34)} L${r1(x + w / 2)} ${base} H${r1(x + w * 0.1)}Z" fill="#e2cfb4"/>`
  s += `<path d="M${r1(x - w * 0.42)} ${r1(top)} L${x} ${r1(top - w * 0.6)} L${r1(x + w * 0.42)} ${r1(top)}Z" fill="#7a3a2e"/>`
  s += win(r1(x - w * 0.12), r1(base - h * 0.32), r1(w * 0.24), r1(h * 0.2), '#3b2a20')
  const cx = x
  const cy = r1(top + w * 0.1)
  const len = h * 0.62
  for (const a of [20, 110, 200, 290]) {
    const t = (a * Math.PI) / 180
    const ex = r1(cx + Math.cos(t) * len)
    const ey = r1(cy + Math.sin(t) * len)
    const px = r1(Math.cos(t + Math.PI / 2) * 7)
    const py = r1(Math.sin(t + Math.PI / 2) * 7)
    s += `<path d="M${cx} ${cy} L${ex} ${ey}" stroke="#5a3a2a" stroke-width="2.4"/>`
    s += `<path d="M${r1(cx + (ex - cx) * 0.2)} ${r1(cy + (ey - cy) * 0.2)} L${ex} ${ey} L${r1(+ex + +px)} ${r1(+ey + +py)} L${r1(cx + (ex - cx) * 0.2 + +px)} ${r1(cy + (ey - cy) * 0.2 + +py)}Z" fill="#f3e6d2"/>`
  }
  s += `<circle cx="${cx}" cy="${cy}" r="3.4" fill="#5a3a2a"/>`
  return s
}

places['ruy-lopez'] = {
  title: 'Ruy Lopez (Spanish Game) : village espagnol blanc au soleil couchant',
  art:
    sky('e-ciel', [[0, '#7a2a5a'], [0.45, '#e2603c'], [1, '#ffc46a']]) +
    `<circle cx="120" cy="150" r="40" fill="#ffe39a"/><circle cx="120" cy="150" r="58" fill="#ffe39a" opacity="0.2"/>` +
    hills(176, 16, 3, '#c25a3a') +
    windmill(70, 178, 58) + windmill(300, 170, 64) + windmill(360, 184, 44) +
    hills(198, 10, 4, '#a8452e', 1) +
    // maisons blanches en escalier
    [[110, 236, 54, 40], [160, 228, 46, 48], [204, 238, 52, 38], [250, 230, 44, 46], [292, 240, 50, 36], [70, 246, 46, 32], [334, 248, 48, 30]]
      .map(([x, b, w, h]) => `<rect x="${x - w / 2}" y="${b - h}" width="${w}" height="${h}" fill="#fff6ea"/><rect x="${x + w * 0.14}" y="${b - h}" width="${w * 0.36}" height="${h}" fill="#e8d6bc"/><path d="M${x - w / 2 - 3} ${b - h} L${x - w * 0.1} ${b - h - 12} H${x + w / 2 + 3} V${b - h}Z" fill="#c4572c"/>` + win(x - w * 0.3, b - h * 0.62, 8, 12, '#3b5a8a') + win(x - w * 0.02, b - h * 0.62, 8, 12, '#3b5a8a'))
      .join('') +
    // clocher
    `<rect x="186" y="150" width="22" height="82" fill="#fff6ea"/><rect x="200" y="150" width="8" height="82" fill="#e8d6bc"/><path d="M182 150 L197 126 L212 150Z" fill="#c4572c"/>` + win(192, 160, 10, 16, '#3b2a20') +
    hills(258, 8, 5, '#9a4a2e') +
    roundTree(30, 286, 12, '#6a8a3a', '#4f6e2a', '#5a3820') + roundTree(372, 288, 13, '#6a8a3a', '#4f6e2a', '#5a3820') +
    hills(290, 10, 4, '#7c3a2a', 1) +
    `<path d="M-10 310 C70 298 150 306 220 308 C290 310 340 300 410 304 V350 H-10Z" fill="#5e2a2a"/>`,
  zones: [
    { background: '#b5502f', subtitle: 'La place du village' },
    { background: '#8a3a3a', subtitle: 'Les ruelles blanches' },
    { background: '#6a3a5a', subtitle: 'La route des moulins' },
    { background: '#5a2a40', subtitle: 'La colline' },
  ],
  decor: 'windmills',
}

places['queens-gambit'] = {
  title: "Queen's Gambit : jardin royal à la française, avec une couronne sur le portail",
  art:
    sky('j-ciel', [[0, '#6aa8e0'], [0.7, '#c4e2f4'], [1, '#f4f0dc']]) +
    `<path d="M48 62 q12 -15 28 -5 q14 -12 28 3 q18 -2 15 12 H44 q-7 -5 4 -10Z" fill="#ffffff" opacity="0.9"/>` +
    // château au fond
    `<rect x="110" y="150" width="180" height="56" fill="#f0e2c8"/><rect x="230" y="150" width="60" height="56" fill="#d2bf9e"/>` +
    `<path d="M104 150 L130 126 H270 L296 150Z" fill="#4a5a8a"/><path d="M230 126 H270 L296 150 H230Z" fill="#36436c"/>` +
    [124, 148, 172, 196, 220, 244, 268].map((x) => win(x, 164, 10, 22, '#3b5a8a')).join('') +
    hills(210, 6, 4, '#7cb85a') +
    // parterre géométrique
    `<path d="M-10 226 H410 V300 H-10Z" fill="#6aa84a"/>` +
    `<path d="M200 226 L40 300 M200 226 L360 300 M200 226 V300 M-10 262 H410" stroke="#e8dcc0" stroke-width="5"/>` +
    `<path d="M120 246 q20 -12 40 0 q-20 12 -40 0Z M240 246 q20 -12 40 0 q-20 12 -40 0Z M60 282 q24 -12 48 0 q-24 12 -48 0Z M292 282 q24 -12 48 0 q-24 12 -48 0Z" fill="#3f8a3a"/>` +
    // topiaires en cône
    [[30, 242, 36], [370, 242, 36], [88, 232, 26], [312, 232, 26]]
      .map(([x, b, h]) => `<rect x="${x - 2}" y="${b - 6}" width="4" height="8" fill="#6b4a2a"/><path d="M${x - h * 0.28} ${b - 4} L${x} ${b - h} L${x + h * 0.28} ${b - 4}Z" fill="#2f7a3a"/><path d="M${x} ${b - h} L${x + h * 0.28} ${b - 4} H${x}Z" fill="#225e2c"/>`)
      .join('') +
    // portail et couronne
    `<rect x="150" y="212" width="12" height="98" fill="#e8dcc0"/><rect x="238" y="212" width="12" height="98" fill="#e8dcc0"/>` +
    `<path d="M162 230 C180 212 220 212 238 230" fill="none" stroke="#3b3128" stroke-width="5"/>` +
    [170, 182, 194, 206, 218, 230].map((x) => `<rect x="${x}" y="232" width="3" height="78" fill="#3b3128"/>`).join('') +
    `<path d="M170 252 H232" stroke="#3b3128" stroke-width="3"/>` +
    `<path d="M182 210 L186 194 L194 204 L200 188 L206 204 L214 194 L218 210Z" fill="#e2aa50"/>` +
    `<path d="M200 188 L206 204 L214 194 L218 210 H200Z" fill="#b8822e"/>` +
    `<circle cx="186" cy="193" r="2.6" fill="#c2185b"/><circle cx="200" cy="187" r="2.6" fill="#c2185b"/><circle cx="214" cy="193" r="2.6" fill="#c2185b"/>` +
    `<rect x="182" y="210" width="36" height="5" fill="#b8822e"/>` +
    `<path d="M-10 306 C70 296 150 304 220 306 C290 308 340 298 410 302 V350 H-10Z" fill="#3f7a35"/>` +
    dots([[40, 316], [110, 322], [290, 320], [362, 316]], '#f48fb1', 3) +
    dots([[74, 324], [326, 326]], '#ffffff', 3),
  zones: [
    { background: '#2f6b45', subtitle: "L'allée du portail" },
    { background: '#3a5a8a', subtitle: 'Les parterres du roi' },
    { background: '#6a3a5a', subtitle: 'Les bosquets secrets' },
    { background: '#244a33', subtitle: 'Le labyrinthe' },
  ],
  decor: 'garden',
}

// ---------------------------------------------------------------------------------------------
// Décors des cartes : quelques motifs clairs posés sur le côté des zones, comme dans le kit.
function decorFor(kind, height, bg) {
  const light = shade(bg, 0.28)
  const dark = shade(bg, -0.25)
  const spots = []
  for (let y = 70; y < height - 20; y += 130) spots.push([((y / 130) % 2 ? 330 : 30) + ((y * 7) % 13) - 6, y])
  return spots
    .map(([x, y], i) => {
      switch (kind) {
        case 'snow':
          return `<path d="M${x} ${y - 9}V${y + 9}M${x - 8} ${y - 4.5}L${x + 8} ${y + 4.5}M${x - 8} ${y + 4.5}L${x + 8} ${y - 4.5}" stroke="${light}" stroke-width="3" stroke-linecap="round"/>`
        case 'flowers':
          return `<circle cx="${x}" cy="${y}" r="5" fill="#ffe27a"/><circle cx="${x + 12}" cy="${y + 10}" r="4" fill="#f48fb1"/><circle cx="${x - 10}" cy="${y + 12}" r="4" fill="${light}"/>`
        case 'leaves':
          return `<path d="M${x} ${y} q10 -12 20 0 q-10 12 -20 0Z" fill="${i % 2 ? '#f2a33a' : '#e2702a'}" opacity="0.8"/>`
        case 'pines':
          return pine(x, y + 24, 48, light, dark)
        case 'meadow':
          return `<path d="M${x - 14} ${y + 8} q14 -16 28 0" fill="none" stroke="${light}" stroke-width="4" stroke-linecap="round"/><circle cx="${x + 18}" cy="${y - 4}" r="3.5" fill="#ffffff"/>`
        case 'windmills':
          return `<path d="M${x - 9} ${y - 9}L${x + 9} ${y + 9}M${x - 9} ${y + 9}L${x + 9} ${y - 9}" stroke="${light}" stroke-width="3.5" stroke-linecap="round"/><path d="M${x - 5} ${y + 30} L${x - 3} ${y + 4} H${x + 3} L${x + 5} ${y + 30}Z" fill="${light}"/>`
        case 'garden':
          return `<path d="M${x - 9} ${y + 12} L${x} ${y - 14} L${x + 9} ${y + 12}Z" fill="${light}"/>`
      }
    })
    .join('\n')
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16)
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

const BORD = (bg) => `<path d="M0 30 C60 4 120 6 180 16 C240 26 300 22 360 6 V30Z" fill="${bg}"/>`

const cartes = {}
for (const [id, p] of Object.entries(places)) {
  writeFileSync(
    `src/art/lieu-${id}.svg`,
    `<symbol id="lieu-${id}" viewBox="0 0 400 340" preserveAspectRatio="xMidYMax slice">\n<title>${p.title}</title>\n${p.art.replace(/></g, '>\n<')}\n</symbol>\n`,
  )
  // La hauteur réelle des zones dépend du nombre de variantes : on donne une grande hauteur de décor,
  // que la carte coupe.
  cartes[id] = {
    zones: p.zones.map((z, i) => ({
      height: 0,
      background: z.background,
      color: null,
      bord: i ? BORD(z.background) : null,
      viewBox: '0 0 360 1400',
      decor: decorFor(p.decor, 1400, z.background),
      subtitle: z.subtitle,
    })),
    lefts: [],
  }
}
writeFileSync('src/art/cartes-lieux.json', `${JSON.stringify(cartes, null, 2)}\n`)
console.log(`${Object.keys(places).length} lieux dessinés`)
