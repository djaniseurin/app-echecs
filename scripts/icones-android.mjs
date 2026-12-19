// Icônes et écran de démarrage Android, depuis les fichiers de assets/.
// Usage : npm run icones-android
//
// 1. @capacitor/assets (MIT) génère les icônes et splash.png pour toutes les densités.
// 2. Les deux couches de l'icône adaptative sont refaites en pleine résolution (108 dp) :
//    icon-foreground.png (fait par npm run icones) couvre les 108 dp ; le cercle du logo tient dans la zone sûre.
//    @capacitor/assets les réduit à 48 dp et les agrandit avec une marge, ce qui rend l'icône floue et petite.
// 3. L'œuf de l'écran de démarrage d'Android 12 et plus est copié pour chaque densité, agrandi de ZOOM_OEUF
//    autour de son centre : filmé sur un téléphone (Android 17), android-splash-oeuf.png tel quel donnait
//    un œuf 1,247 fois plus petit que celui du splash animé. L'œuf agrandi tient encore dans le cercle visible.
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const BLEU = '#2d3187'
const RES = 'android/app/src/main/res'
const DENSITES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }
const ZOOM_OEUF = 1.247

execSync(
  `npx capacitor-assets generate --android --iconBackgroundColor '${BLEU}' --iconBackgroundColorDark '${BLEU}' ` +
    `--splashBackgroundColor '${BLEU}' --splashBackgroundColorDark '${BLEU}'`,
  { stdio: 'inherit' },
)

for (const [nom, d] of Object.entries(DENSITES)) {
  const icone = Math.round(108 * d)
  await sharp('assets/icon-foreground.png').resize(icone, icone).png().toFile(`${RES}/mipmap-${nom}/ic_launcher_foreground.png`)
  await sharp('assets/icon-background.png').resize(icone, icone).png().toFile(`${RES}/mipmap-${nom}/ic_launcher_background.png`)
  const oeuf = Math.round(288 * d)
  mkdirSync(`${RES}/drawable-${nom}`, { recursive: true })
  const cote = Math.round(1152 / ZOOM_OEUF)
  const bord = Math.round((1152 - cote) / 2)
  await sharp('assets/android-splash-oeuf.png')
    .extract({ left: bord, top: bord, width: cote, height: cote })
    .resize(oeuf, oeuf)
    .png()
    .toFile(`${RES}/drawable-${nom}/splash_oeuf.png`)
}

const adaptative = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`
for (const f of ['ic_launcher', 'ic_launcher_round']) writeFileSync(`${RES}/mipmap-anydpi-v26/${f}.xml`, adaptative)
// Fond de la fenêtre après l'écran de démarrage : le même œuf, à la même place, sous la vue web.
// 286 dp : mesuré sur un téléphone (Android 17), c'est la taille où cet œuf est exactement aussi grand
// que celui de l'écran de démarrage d'Android et que celui du splash animé.
writeFileSync(
  `${RES}/drawable/fond_oeuf.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/dragonnet_bleu" />
    <item android:width="286dp" android:height="286dp" android:gravity="center" android:drawable="@drawable/splash_oeuf" />
</layer-list>
`,
)
console.log('Icône adaptative en 108 dp, œuf de démarrage et fond de fenêtre écrits.')
