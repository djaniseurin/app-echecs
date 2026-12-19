// Vérifie la version de production (dossier dist) dans un vrai Chrome, au toucher, en 360 × 740.
// Le serveur est arrêté après la première visite : tout le reste se passe sans connexion.
// Captures d'écran facultatives : CAPTURES=/un/dossier npm run test:navigateur
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'

const BASE = '/app-echecs/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg' }
const data = JSON.parse(readFileSync('src/data/repertoire.json', 'utf8'))
const puzzles = JSON.parse(readFileSync('src/data/puzzles.json', 'utf8'))
const shots = process.env.CAPTURES
if (shots) mkdirSync(shots, { recursive: true })

// Comme GitHub Pages : l'application est dans un sous-dossier, le reste du site répond 404.
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname
  try {
    if (!path.startsWith(BASE) || path.includes('..')) throw new Error()
    const file = path === BASE ? 'index.html' : path.slice(BASE.length)
    const body = readFileSync(join('dist', file))
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = `http://127.0.0.1:${server.address().port}${BASE}`

const browser = await chromium.launch({ channel: 'chrome' })
const context = await browser.newContext({
  viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'fr-FR', colorScheme: 'light',
})
context.setDefaultTimeout(6000)
// Écoute des sons : chaque son joué est noté dans window.__sons, avec son nom et son délai (en secondes).
await context.addInitScript(() => {
  window.__sons = []
  const names = new WeakMap()
  const read = Response.prototype.arrayBuffer
  Response.prototype.arrayBuffer = async function () {
    const bytes = await read.call(this)
    const match = this.url.match(/sons\/(\w+)\.mp3$/)
    if (match) names.set(bytes, match[1])
    return bytes
  }
  const decode = BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData = async function (bytes, ...rest) {
    const name = names.get(bytes)
    const buffer = await decode.call(this, bytes, ...rest)
    if (name) names.set(buffer, name)
    return buffer
  }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (when = 0, ...rest) {
    window.__sons.push({ son: names.get(this.buffer), delai: Math.round((when - this.context.currentTime) * 100) / 100 })
    return start.call(this, when, ...rest)
  }
})
const sounds = () => page.evaluate(() => window.__sons.splice(0))
const page = await context.newPage()
const problems = []
const foreign = []
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()))
page.on('pageerror', (e) => problems.push(String(e)))
context.on('request', (r) => {
  if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) foreign.push(r.url())
})

let passed = 0
async function check(name, run) {
  try {
    await run()
    passed++
    console.log(`  ✓ ${name}`)
  } catch (error) {
    console.error(`  ✗ ${name}`)
    if (shots) await page.screenshot({ path: join(shots, 'echec.png') })
    console.error('Console :', problems)
    await browser.close()
    server.close()
    throw error
  }
}
const shot = async (name) => {
  if (!shots) return
  await page.waitForTimeout(350)
  await page.screenshot({ path: join(shots, `${name}.png`) })
}

const sq = (s) => page.locator(`[data-square="${s}"]`)
const myTurn = () => page.locator('.board.interactive').waitFor()
const name = (s) => sq(s).getAttribute('aria-label')
const button = (text) => page.getByRole('button', { name: text, exact: true })

// Cases de départ et d'arrivée recalculées avec chess.js, indépendamment de l'application.
const { Chess } = await import('chess.js')
const squares = (id) => {
  const chess = new Chess()
  return data.find((v) => v.id === id).moves.map(([san]) => {
    const { from, to } = chess.move(san)
    return [from, to]
  })
}
const tapMove = async ([from, to]) => {
  await myTurn()
  await sq(from).tap()
  await sq(to).tap()
}
async function dragMove([from, to]) {
  await myTurn()
  const a = await sq(from).boundingBox()
  const b = await sq(to).boundingBox()
  const cdp = await context.newCDPSession(page)
  const at = (k) => [{ x: a.x + 22 + (b.x - a.x) * k, y: a.y + 22 + (b.y - a.y) * k }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
  for (const k of [0.2, 0.5, 0.8, 1]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(k) })
  await shot('glisser')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}
async function layoutOk() {
  const bad = await page.evaluate(() => {
    const out = []
    const width = document.documentElement.scrollWidth
    if (width > innerWidth) out.push(`défilement horizontal : ${width}`)
    for (const el of document.querySelectorAll('button, a, .segments label, .switch')) {
      const { width: w, height: h } = el.getBoundingClientRect()
      if (w && (w < 44 || h < 44)) out.push(`${el.className || el.textContent} ${w}×${h}`)
    }
    return out
  })
  assert.deepEqual(bad, [])
}

console.log('\nVersion de production, Chrome, 360 × 740, écran tactile')

await check("s'installe et garde l'application en mémoire", async () => {
  await page.goto(url)
  await page.evaluate(() => caches.open('pawnfish-precache-autre-site'))
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
  assert.equal(scope, url)
  const cdp = await context.newCDPSession(page)
  const { errors, url: manifest } = await cdp.send('Page.getAppManifest')
  assert.ok(manifest.endsWith('.webmanifest'))
  assert.deepEqual(errors, [])
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  // Chrome refuse l'installation dans la fenêtre privée utilisée par ce test : seule réserve admise.
  assert.deepEqual(installabilityErrors.filter((e) => e.errorId !== 'in-incognito'), [])
})

await new Promise((r) => {
  server.close(r)
  server.closeAllConnections()
})
await context.setOffline(true)
console.log('  — serveur arrêté et connexion coupée —')

await check("s'ouvre sans connexion", async () => {
  await assert.rejects(fetch(url))
  await page.reload()
  // Premier lancement : trois écrans de présentation, que l'on peut passer.
  await page.getByRole('heading', { name: 'Voici ton œuf de dragon' }).waitFor()
  await layoutOk()
  await shot('premier-lancement')
  await button('Passer').tap()
  await page.getByRole('heading', { name: 'Mes ouvertures' }).waitFor()
  await layoutOk()
  await shot('accueil')
})

await check("le splash s'affiche une fois par lancement, un toucher le passe", async () => {
  const splash = page.locator('.splash')
  const gone = async () => {
    const start = Date.now()
    await splash.waitFor({ state: 'detached', timeout: 5000 })
    return Date.now() - start
  }
  // Fin naturelle : animation (2,45 s) puis fondu (0,3 s).
  await page.reload()
  await splash.waitFor()
  assert.equal(await page.title(), 'Dragonnet')
  assert.equal(await splash.getByRole('heading', { name: 'Dragonnet' }).count(), 1)
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(45, 49, 135)')
  await shot('splash')
  const natural = await gone()
  assert.ok(natural > 2000 && natural < 3800, `durée ${natural} ms`)
  await page.getByRole('heading', { name: 'Mes ouvertures' }).waitFor()
  // Pas de nouveau splash en changeant d'écran : seulement au lancement suivant.
  await page.getByRole('link', { name: 'Réglages' }).tap()
  await page.getByRole('heading', { name: 'Réglages' }).waitFor()
  await page.goBack()
  await page.getByRole('heading', { name: 'Mes ouvertures' }).waitFor()
  assert.equal(await splash.count(), 0)
  // Un toucher passe le splash : seul le fondu de 0,3 s reste.
  await page.reload()
  await splash.waitFor()
  await page.waitForTimeout(300)
  // Durée mesurée dans la page, du toucher à la disparition du splash.
  const timing = page.evaluate(
    () =>
      new Promise((resolve) => {
        let touched = 0
        addEventListener('pointerdown', () => (touched = performance.now()), { capture: true, once: true })
        new MutationObserver((_, observer) => {
          if (touched && !document.querySelector('.splash')) {
            observer.disconnect()
            resolve(performance.now() - touched)
          }
        }).observe(document.body, { childList: true, subtree: true })
      }),
  )
  await splash.tap()
  const tapped = await timing
  assert.ok(tapped < 500, `toucher : ${Math.round(tapped)} ms`)
  // Animations réduites : l'image finale 0,6 s, sans animation.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await splash.waitFor()
  assert.equal(await page.locator('.sp .naissance').evaluate((e) => getComputedStyle(e).animationName), 'none')
  assert.equal(await page.locator('.splash h1').evaluate((e) => getComputedStyle(e).opacity), '1')
  const reduced = await gone()
  assert.ok(reduced > 400 && reduced < 1200, `animations réduites : ${reduced} ms`)
  await page.emulateMedia({ reducedMotion: null })
  await page.getByRole('heading', { name: 'Mes ouvertures' }).waitFor()
})

const dragon = squares('sic-dra')
await check('« Réviser aujourd’hui » présente la nouvelle variante, coup par coup', async () => {
  await page.getByRole('button', { name: /Réviser aujourd'hui/ }).tap()
  await page.getByText('Nouvelle variante').waitFor()
  for (let i = 0; i < 5; i++) await button('Coup suivant').tap()
  await page.getByText("L'Open Sicilian.").waitFor()
  await layoutOk()
  await shot('apprendre')
  await button('Coup précédent').tap()
  await page.getByText('Empêche e5 et prépare ...Nf6.').waitFor()
  await page.locator('.moves button').last().tap()
  await page.getByText('À retenir').waitFor()
  await shot('apprendre-fin')
})

await check('une variante complète se joue au toucher', async () => {
  await sounds()
  await button("M'entraîner").tap()
  await myTurn()
  await page.waitForTimeout(450)
  await sq('c7').tap()
  assert.match(await name('c5'), /vide, coup possible/)
  await layoutOk()
  await shot('entrainer')
  await sq('c5').tap()
  assert.equal(await name('c5'), 'c5, pion noir')
  const t0 = Date.now()
  await myTurn()
  const wait = Date.now() - t0
  assert.ok(wait > 600 && wait < 1800, `White a répondu en ${wait} ms`)

  // Deux erreurs sur ...d6 : la pièce revient, puis la pièce à jouer est montrée.
  await tapMove(['g8', 'h6'])
  await page.getByText("...Nh6 n'est pas le coup. Essaie encore.").waitFor()
  assert.equal(await name('g8'), 'g8, Knight noir')
  assert.equal(await name('h6'), 'h6, vide')
  assert.equal(await page.locator('.hint-from').count(), 0)
  await tapMove(['h7', 'h5'])
  assert.match(await name('d7'), /indice/)
  await shot('erreur')
  await tapMove(dragon[3])

  // Toucher l'écran pendant l'attente fait jouer White tout de suite.
  const t1 = Date.now()
  await page.locator('.panel').tap()
  await myTurn()
  assert.ok(Date.now() - t1 < 500)

  await dragMove(dragon[5])
  await tapMove(dragon[7])

  // ...a6 existe dans les données (Najdorf) : pas une erreur.
  await tapMove(['a7', 'a6'])
  await page.getByText('Ce coup mène à la Najdorf Variation. Ton répertoire joue ...g6.').waitFor()
  await shot('najdorf')

  await button('Indice').tap()
  assert.match(await name('g7'), /indice/)
  assert.equal(await page.locator('.hint-to').count(), 0)
  await button('Montrer la case').tap()
  assert.match(await name('g6'), /indice/)
  await shot('indice')
  for (let i = 9; i < dragon.length; i += 2) await tapMove(dragon[i])
})

await check('les sons : coup, prise, erreur, au bon moment, hors connexion', async () => {
  await page.waitForTimeout(400)
  const heard = await sounds()
  const names = heard.map((s) => s.son)
  // Les 5 sons ont été chargés depuis le cache, sans connexion : aucun son sans nom.
  assert.ok(!names.includes(undefined), JSON.stringify(heard))
  // ...Nh6 et ...h5 hors répertoire, ...a6 d'une autre variante : trois erreurs.
  assert.equal(names.filter((n) => n === 'wrong').length, 3, JSON.stringify(heard))
  // 3...cxd4, posé au doigt : la pièce est déjà sur sa case, le son part tout de suite.
  // 4.Nxd4, joué par l'application : la pièce glisse, le son part à son arrivée (0,18 s).
  // (L'horloge audio avance par petits pas : on admet 0,02 s d'écart.)
  const near = (value, target) => Math.abs(value - target) <= 0.02
  const captures = heard.filter((s) => s.son === 'capture')
  assert.ok(captures.length === 2 && near(captures[0].delai, 0) && near(captures[1].delai, 0.18), JSON.stringify(captures))
  // Les coups simples touchés ou joués par l'application sonnent aussi à l'arrivée de la pièce.
  assert.ok(heard.filter((s) => s.son === 'move').every((s) => near(s.delai, 0.18)), JSON.stringify(heard))
  // Variante finie avec des erreurs, pas encore maîtrisée : pas de son de réussite.
  assert.ok(!names.includes('good'))
  assert.ok(names.every((n) => ['move', 'capture', 'check', 'wrong'].includes(n)))
})

await check('seuls les coups ratés sont rejoués, puis le résultat est juste', async () => {
  await page.getByText('Coups à reprendre').waitFor()
  await shot('reprise')
  await tapMove(dragon[3])
  await page.locator('.panel').tap()
  await tapMove(dragon[9])
  await page.getByText('À retenir').waitFor()
  await page.getByRole('heading', { name: '3 erreurs' }).waitFor()
  await page.getByText('Niveau 0', { exact: true }).waitFor()
  await page.getByText('À revoir demain', { exact: true }).waitFor()
  await layoutOk()
  await shot('resultat')
  // Deux nouvelles variantes par jour : la seconde attend, on s'arrête ici.
  await button('Continuer').waitFor()
  await button('Arrêter').tap()
  await page.getByText("Une nouvelle variante t'attend.").waitFor()
  await page.getByText("1 jour d'affilée").waitFor()
})

await check("la progression survit à la fermeture de l'application", async () => {
  await page.reload()
  await page.getByText("1 jour d'affilée").waitFor()
  await page.getByRole('link', { name: /Sicilian Defense/ }).tap()
  assert.equal(await page.locator('.etape').count(), data.filter((v) => v.opening === 'sicilian').length)
  await layoutOk()
  await shot('liste')
  await page.getByRole('link', { name: 'Dragon: basic setup, Niveau 0' }).tap()
  await page.getByText('Niveau 0. À revoir demain').waitFor()
  await shot('fiche')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
})

await check('la variante surprise cache son nom jusqu’à la fin', async () => {
  await button('Variante surprise').tap()
  const main = data.filter((v) => v.opening === 'sicilian' && !v.alternative)
  const lines = main.map((v) => ({ v, moves: squares(v.id) }))
  let ply = 1
  const label = (n) => (n % 2 ? `${Math.ceil(n / 2)}.` : '')
  let candidates = lines
  for (;;) {
    await myTurn()
    const text = await page.locator('body').innerText()
    const header = await page.locator('.header').innerText()
    for (const v of main) assert.ok(!text.includes(v.name) && !header.includes(v.trigger), `nom visible : ${v.name}`)
    const white = await page.locator('.adverse b').innerText()
    candidates = candidates.filter(({ v }) => label(ply) + v.moves[ply - 1]?.[0] === white)
    assert.ok(candidates.length, `coup inconnu : ${white}`)
    if (ply === 5) await shot('surprise')
    await tapMove(candidates[0].moves[ply])
    ply += 2
    const over = candidates.find(({ moves }) => moves.length === ply - 1)
    if (over && candidates.length === 1) {
      await page.locator('.panel').tap()
      await page.getByText(over.v.name, { exact: true }).waitFor()
      await page.getByRole('heading', { name: 'Sans faute' }).waitFor()
      // La Dragon a déjà été jouée plus haut : sans faute avant sa date, elle reste au niveau 0.
      await page.getByText(over.v.id === 'sic-dra' ? 'Révision en avance : tu restes au niveau 0' : 'Niveau 0 → 1', { exact: true }).waitFor()
      await page.getByText('À revoir demain', { exact: true }).waitFor()
      break
    }
    await page.locator('.panel').tap()
  }
  await shot('surprise-fin')
  await button('Terminer').tap()
})

await check('export, effacement puis import redonnent la même progression', async () => {
  await page.getByRole('button', { name: 'Retour' }).tap()
  await page.getByRole('link', { name: 'Réglages' }).tap()
  await layoutOk()
  await shot('reglages')
  const stored = () => page.evaluate(() => new Promise((done) => {
    const open = indexedDB.open('ouvertures-echecs-entrainement')
    open.onsuccess = () => {
      const get = open.result.transaction('donnees').objectStore('donnees').get('progression')
      get.onsuccess = () => { open.result.close(); done(get.result) }
    }
  }))
  const before = await stored()
  assert.equal(Object.keys(before.variants).length >= 1, true)
  // Le partage système n'existe pas dans ce test : on passe par le téléchargement.
  await page.evaluate(() => { navigator.canShare = () => false })
  const [download] = await Promise.all([page.waitForEvent('download'), button('Exporter ma progression').tap()])
  const file = await download.path()
  await button('Effacer ma progression').tap()
  await shot('confirmation')
  await button('Annuler').tap()
  assert.deepEqual(await stored(), before)
  await button('Effacer ma progression').tap()
  await button('Effacer').tap()
  await page.getByText('Progression effacée.').waitFor()
  assert.deepEqual(await stored(), { variants: {}, puzzles: {}, days: [], stage: 0 })
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await page.getByText('Ce fichier ne vient pas de cette application.').waitFor()
  await page.locator('input[type=file]').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: readFileSync(file) })
  await button('Importer').tap()
  await page.getByText('Progression importée.').waitFor()
  assert.deepEqual(await stored(), before)
})

await check('tactique : erreur, indice et réussite au toucher, des deux côtés de l’échiquier', async () => {
  // Progression enregistrée par la première version publiée, sans exercices : rien ne doit se perdre.
  await page.evaluate(() => new Promise((done) => {
    const open = indexedDB.open('ouvertures-echecs-entrainement')
    open.onsuccess = () => {
      const tx = open.result.transaction('donnees', 'readwrite')
      const store = tx.objectStore('donnees')
      const get = store.get('progression')
      get.onsuccess = () => { const { puzzles: _, stage: __, ...old } = get.result; store.put(old, 'progression') }
      tx.oncomplete = () => { open.result.close(); done() }
    }
  }))
  await page.reload()
  await page.getByRole('button', { name: 'Retour' }).tap()
  await page.getByText("1 jour d'affilée").waitFor()
  await page.getByRole('link', { name: 'Tactique' }).tap()
  await page.getByText(/^0 \/ 1\s000 exercices réussis$/).waitFor()
  await layoutOk()
  await shot('tactique')
  await page.getByRole('button', { name: /S'exercer/ }).tap()

  const sides = new Set()
  let solved = 0
  for (let i = 0; i < 12; i++) {
    const { moves, fen } = puzzles[i]
    const me = fen.split(' ')[1] === 'w' ? 'b' : 'w'
    const chess = new Chess(fen)
    const uci = moves.split(' ')
    for (let k = 0; k < uci.length; k++) {
      const move = [uci[k].slice(0, 2), uci[k].slice(2, 4)]
      if (k % 2) {
        await myTurn()
        assert.equal(await page.locator('[data-square]').last().getAttribute('data-square'), me === 'w' ? 'h1' : 'a8')
        if (i === 0 && k === 1) {
          const wrong = chess.moves({ verbose: true }).find((m) => m.from !== move[0] && !m.san.endsWith('#'))
          await tapMove([wrong.from, wrong.to])
          await page.getByText("n'est pas le coup").waitFor()
          await shot('tactique-erreur')
          await page.waitForTimeout(450)
          await button('Indice').tap()
          assert.match(await name(move[0]), /indice/)
        }
        if (!sides.has(me)) {
          await layoutOk()
          await shot(`tactique-${me}`)
        }
        await tapMove(move)
      }
      chess.move({ from: move[0], to: move[1], promotion: 'q' })
    }
    sides.add(me)
    await page.getByText(i === 0 ? "Terminé, avec de l'aide." : 'Réussi.').waitFor()
    if (i) solved++
    if (i < 2) await shot(`tactique-fin-${i}`)
    if (sides.size === 2 && i > 1) break
    await button('Suivant').tap()
  }
  assert.equal(sides.size, 2)
  await button('Arrêter').tap()
  await page.getByText(new RegExp(`^${solved} / 1\\s000 exercices réussis$`)).waitFor()
  await page.getByRole('link', { name: /Fourchette/ }).tap()
  await page.getByRole('heading', { name: 'Fourchette' }).waitFor()
  await page.getByRole('button', { name: 'Retour' }).tap()
  await page.getByRole('link', { name: 'Ouvertures' }).tap()
  await page.getByRole('link', { name: 'Réglages' }).tap()
})

await check('le thème sombre s’applique et reste après redémarrage', async () => {
  await page.getByRole('radio', { name: 'Sombre' }).tap()
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
  await page.waitForTimeout(200)
  await page.reload()
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
  await page.getByRole('button', { name: 'Retour' }).tap()
  await shot('accueil-sombre')
  await page.getByRole('link', { name: /King's Indian/ }).tap()
  await shot('liste-sombre')
  await page.getByRole('link', { name: /^Basic setup,/ }).tap()
  await button("M'entraîner").tap()
  await myTurn()
  await shot('entrainer-sombre')
})

await check('une variante avec les blancs se joue au toucher, échiquier côté blanc', async () => {
  const ruy = data.find((v) => v.opening === 'ruy-lopez')
  const moves = squares(ruy.id)
  await page.evaluate(() => { location.hash = '/' })
  await page.getByRole('heading', { name: 'Avec les blancs' }).waitFor()
  await page.getByRole('link', { name: /Ruy Lopez/ }).tap()
  await button('Les idées clés').tap()
  await page.getByRole('dialog', { name: 'Les idées clés' }).waitFor()
  await page.getByText('Attaque le défenseur de e5').waitFor()
  await layoutOk()
  await shot('idees')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.getByRole('link', { name: new RegExp(`^${ruy.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')},`) }).tap()
  await button("M'entraîner").tap()
  await page.getByText('Tu joues les blancs. À toi de commencer.').waitFor()
  // Coup impossible (e2-e5) : son d'erreur, et la pièce reste à sa place.
  await sounds()
  await myTurn()
  await sq('e2').tap()
  await sq('e5').tap()
  await page.waitForTimeout(100)
  assert.deepEqual((await sounds()).map((s) => s.son), ['wrong'])
  assert.match(await name('e2'), /pion blanc/)
  // Vu côté blanc : a8 en haut à gauche, h1 en bas à droite.
  assert.equal(await page.locator('[data-square]').first().getAttribute('data-square'), 'a8')
  assert.equal(await page.locator('[data-square]').last().getAttribute('data-square'), 'h1')
  await layoutOk()
  await shot('blancs')
  for (let i = 0; i < moves.length; i += 2) {
    await myTurn()
    await tapMove(moves[i])
    if (i + 1 < moves.length) await page.locator('.panel').tap()
  }
  await page.getByRole('heading', { name: 'Sans faute' }).waitFor()
  await page.getByText(ruy.name, { exact: true }).waitFor()
  await shot('blancs-fin')
  // Variante sans faute : la réussite sonne une seule fois, à la fin.
  const heard = (await sounds()).map((s) => s.son)
  assert.equal(heard.filter((n) => n === 'good').length, 1, heard.join(' '))
  assert.equal(heard.at(-1), 'good')
  assert.ok(!heard.includes('wrong'))
})

await check('le réglage « Son » coupe tous les sons', async () => {
  await page.evaluate(() => { location.hash = '/reglages' })
  const sons = page.getByRole('switch', { name: 'Son', exact: true })
  await sons.waitFor()
  assert.equal(await sons.isChecked(), true)
  await sons.tap()
  assert.equal(await sons.isChecked(), false)
  await sounds()
  await page.evaluate((id) => { location.hash = '/apprendre/' + id }, 'sic-dra')
  for (let i = 0; i < 6; i++) await button('Coup suivant').tap()
  await page.evaluate(() => { location.hash = '/reglages' })
  await page.getByRole('switch', { name: 'Son', exact: true }).tap()
  assert.deepEqual(await sounds(), [])
  // Réactivé : le coup suivant sonne de nouveau.
  await page.evaluate((id) => { location.hash = '/apprendre/' + id }, 'sic-dra')
  await button('Coup suivant').tap()
  await page.waitForTimeout(100)
  assert.deepEqual((await sounds()).map((s) => s.son), ['move'])
})

await check('le bouton de don est en haut des réglages, et nulle part ailleurs', async () => {
  // Absent de l'écran d'entraînement.
  await page.evaluate((id) => { location.hash = '/entrainer/' + id }, 'sic-dra')
  await page.locator('.board').waitFor()
  assert.equal(await page.getByText('Soutenir Dragonnet').count(), 0)
  await page.evaluate(() => { location.hash = '/reglages' })
  const lien = page.getByRole('link', { name: /Soutenir Dragonnet/ })
  await lien.waitFor()
  assert.equal(await lien.getAttribute('href'), 'https://ko-fi.com/djaniseurin')
  assert.equal(await lien.getAttribute('target'), '_blank')
  assert.equal(await lien.getAttribute('rel'), 'noopener noreferrer')
  await page.getByText("Dragonnet est gratuite et sans pub. Si elle t'aide, tu peux m'offrir un petit don.").waitFor()
  assert.match(await page.locator('.soutien').innerText(), /Version \d+\.\d+\.\d+/)
  // Le premier élément de l'écran Réglages.
  assert.equal(await page.locator('.soutien').evaluate((e) => !e.previousElementSibling), true)
  const box = await lien.boundingBox()
  assert.ok(box.height >= 44, `bouton haut de ${box.height} px`)
  await lien.scrollIntoViewIfNeeded()
  await layoutOk()
  await shot('soutien')
})

await check('les ouvertures à travailler et le nombre de nouvelles variantes se règlent', async () => {
  await page.evaluate(() => { location.hash = '/reglages' })
  const box = page.getByRole('checkbox', { name: "Queen's Gambit", exact: true })
  assert.equal(await page.getByRole('checkbox', { name: 'Sicilian Defense' }).isChecked(), true)
  assert.equal(await box.isChecked(), false)
  await box.tap()
  await page.getByRole('radio', { name: '3 nouvelles variantes par jour' }).tap()
  await page.waitForTimeout(200)
  await page.reload()
  assert.equal(await page.getByRole('checkbox', { name: "Queen's Gambit", exact: true }).isChecked(), true)
  assert.equal(await page.getByRole('radio', { name: '3 nouvelles variantes par jour' }).isChecked(), true)
  await layoutOk()
})

await check('toutes les variantes s’ouvrent en mode Apprendre sans débordement', async () => {
  for (const v of data) {
    await page.evaluate((id) => { location.hash = `/apprendre/${id}` }, v.id)
    await page.getByRole('heading', { name: v.name, exact: true }).waitFor()
    await page.locator('.moves button').last().tap()
    await page.getByText(v.takeaway).waitFor()
    await layoutOk()
  }
})

await check("le cache d'un autre site de la même origine est intact", async () => {
  const names = await page.evaluate(() => caches.keys())
  assert.ok(names.includes('pawnfish-precache-autre-site'))
  assert.ok(names.filter((n) => !n.startsWith('pawnfish')).every((n) => n.startsWith('ouvertures-echecs-entrainement')))
})

await check('aucune erreur dans la console, aucune requête vers un autre site', async () => {
  assert.deepEqual(problems, [])
  assert.deepEqual(foreign, [])
})

await browser.close()
console.log(`\n${passed} vérifications réussies\n`)
