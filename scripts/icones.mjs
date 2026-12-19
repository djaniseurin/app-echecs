// Icônes de l'application, depuis assets/logo-dragonnet.png (1024 px, fond #2d3187, cercle à 88 % de la largeur).
// Usage : npm run icones, puis npm run icones-android pour l'application Android.
//
// - Version web : 192 et 512 px, l'icône de l'iPhone, et l'icône « maskable » réduite à 90 % :
//   le cercle (79 %) reste dans la zone sûre de 80 % que le téléphone ne rogne jamais.
// - Android : sources de l'icône adaptative de 108 dp. Le logo est réduit à 75 dp pour que son cercle
//   (66 dp) tienne dans la zone sûre de l'icône ; le fond uni a la couleur du fond du logo.
import sharp from 'sharp'

const BLEU = '#2d3187'
const LOGO = 'assets/logo-dragonnet.png'

const centre = (taille, logo, fond) =>
  sharp({ create: { width: taille, height: taille, channels: 4, background: fond } })
    .composite([{ input: logo, gravity: 'centre' }])
    .png()

for (const [fichier, taille] of [['public/icone-192.png', 192], ['public/icone-512.png', 512], ['public/apple-touch-icon.png', 180]]) {
  await sharp(LOGO).resize(taille, taille).png().toFile(fichier)
}
await centre(512, await sharp(LOGO).resize(461, 461).toBuffer(), BLEU).toFile('public/icone-maskable-512.png')

// Icône adaptative Android : dessinée sur 1080 px pour 108 dp.
await sharp(LOGO).toFile('assets/icon-only.png')
await centre(1080, await sharp(LOGO).resize(750, 750).toBuffer(), { r: 0, g: 0, b: 0, alpha: 0 }).toFile('assets/icon-foreground.png')
await sharp({ create: { width: 1080, height: 1080, channels: 3, background: BLEU } }).png().toFile('assets/icon-background.png')
console.log('Icônes web et sources Android écrites.')
