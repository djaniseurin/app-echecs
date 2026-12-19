# Dragonnet

**Dragonnet : tes ouvertures d'échecs.** Application d'entraînement aux ouvertures d'échecs, avec les noirs et avec les blancs, et 1 000 exercices de tactique. Elle fonctionne sans connexion et garde la progression sur le téléphone. Son écran d'accueil s'appelle toujours « Mes ouvertures ».

Elle existe en deux versions : la version web (à installer depuis le navigateur) et une application Android, faite avec Capacitor.

## Commandes

À taper dans le Terminal, dans le dossier `app-echecs`.

| Commande | Effet |
| --- | --- |
| `npm install` | Installe les bibliothèques. À faire une fois par ordinateur. |
| `npm run dev` | Ouvre l'application sur http://localhost:5173. `Ctrl + C` pour arrêter. |
| `npm test` | Vérifie les données et les règles de révision. |
| `npm run test:navigateur` | Teste la version de production dans Chrome, sans connexion. |
| `npm run build` | Fabrique la version à publier, dans `dist`. |
| `npm run icones-android` | Refait les icônes et l'écran de démarrage Android depuis `assets/`. |

## Publier sur GitHub Pages

L'adresse sera `https://djaniseurin.github.io/app-echecs/`. Avec un compte gratuit, le dépôt doit être public : tout le monde pourra lire le code, mais jamais ta progression.

1. Installe l'outil de GitHub, puis connecte-toi (choisis GitHub.com, HTTPS, puis le navigateur) :
   `brew install gh` puis `gh auth login`
2. Garde ton adresse e-mail privée. Sur https://github.com/settings/emails, coche « Keep my email addresses private » et copie l'adresse en `@users.noreply.github.com`.
3. Prépare le dossier :
   `git init -b main`
   `git config user.email "L'ADRESSE-COPIÉE"`
   `git add .`
   `git commit -m "Première version"`
4. Crée le dépôt et envoie le code :
   `gh repo create app-echecs --public --source=. --push`
5. Sur la page du dépôt : **Settings**, **Pages**, puis **Source : GitHub Actions**.
6. Onglet **Actions**, **Publier**, **Run workflow**. Un premier essai en rouge est normal s'il est parti avant l'étape 5.

Pour publier une modification ensuite : `git add .`, `git commit -m "Ce que j'ai changé"`, `git push`. L'accueil de l'application proposera « Mettre à jour ».

## Installer sur le téléphone

**iPhone, dans Safari** : ouvre l'adresse, touche le bouton Partager, puis « Sur l'écran d'accueil », puis « Ajouter ».

**Android, dans Chrome** : ouvre l'adresse, touche le menu ⋮, puis « Ajouter à l'écran d'accueil » ou « Installer l'application ».

Ouvre ensuite l'icône une première fois avec la connexion. Après cela, elle marche en mode avion. Sur iPhone, installe l'application **avant** de t'entraîner : elle ne partage pas sa progression avec l'onglet Safari.

## Application Android

L'identifiant de l'application est `io.github.djaniseurin.dragonnet` (dans `capacitor.config.ts`). **Ne le change jamais** : le téléphone verrait une autre application, et la progression serait perdue.

La première fois, installe Java et les outils Android :
`brew install openjdk@21` puis `brew install --cask android-commandlinetools`

Puis, à chaque nouvelle version :
1. `npm run build` puis `npx cap sync android` : copie la version web dans le projet Android.
2. `cd android` puis `JAVA_HOME=/opt/homebrew/opt/openjdk@21 ANDROID_HOME=/opt/homebrew/share/android-commandlinetools ./gradlew assembleDebug` : fabrique `android/app/build/outputs/apk/debug/app-debug.apk`.
3. Téléphone branché en USB, avec le « Débogage USB » activé dans les options pour les développeurs :
   `/opt/homebrew/share/android-commandlinetools/platform-tools/adb install -r app/build/outputs/apk/debug/app-debug.apk`

L'application Android garde sa progression à part de la version web. Pour passer de l'une à l'autre : Réglages, « Exporter ma progression », puis « Importer un fichier » dans l'autre.

**Icône et démarrage** : les fichiers sources sont dans `assets/`. `npm run icones-android` génère les icônes avec `@capacitor/assets`, puis refait l'icône adaptative en pleine résolution (fond `#2d3187`) et copie l'œuf de l'écran de démarrage d'Android 12 et plus (`android-splash-oeuf.png`). Les anciens Android affichent `splash.png`.

**Passage sans saut** (Android 12 et plus) : dès la première image, `MainActivity.java` pose par-dessus la page un calque avec le même œuf, à la même place (`res/drawable/fond_oeuf.xml`). La page se dessine dessous ; quand le splash animé est à l'écran, il appelle `Demarrage.pret()` (`DemarragePlugin.java`) et le calque disparaît d'un coup.

**Splash animé** : `src/screens/Splash.tsx` affiche un bébé dragon qui sort de son œuf, une fois par lancement, puis un fondu de 0,3 s vers l'accueil. Un toucher le passe ; avec les animations réduites, l'image finale reste 0,6 s. Le dessin et le CSS viennent tels quels de `splash-eclosion.html` : `node scripts/extraire-splash.mjs splash-eclosion.html` les recopie dans `src/splash/` (seuls changements : les noms d'animation reçoivent le préfixe `sp-`, pour ne pas se mélanger avec ceux du kit, et la police devient Nunito).

## Ajouter une variante

Dans `src/data/repertoire.json`, ajoute un bloc à la fin de la liste, avec une virgule après le bloc précédent :

```json
{"id":"sic-nouvelle","opening":"sicilian","group":"Répertoire principal","name":"Nom de la variante","trigger":"2.b3","takeaway":"L'idée à retenir.","alternative":false,"moves":[
  ["e4","Commentaire du coup blanc."],
  ["c5","Commentaire de ton coup."]
]}
```

- `id` : unique, et à ne plus changer ensuite, car ta progression y est attachée.
- `opening` : l'identifiant d'une ouverture de `src/data/ouvertures.json` (`sicilian`, `ruy-lopez`…).
- `group` : `À apprendre en premier`, `Répertoire principal`, `Si Black ne joue pas 2...Nc6`, `Pièges à connaître` ou `Alternatives`.
- `alternative` : `true` si tu joues autre chose que ton répertoire dans une position déjà présente.
- `moves` : commence toujours par le coup blanc et finit par un coup de ton camp (noir ou blanc, selon le champ `side` de l'ouverture). Notation anglaise, sans numéro.

Dans `tests/donnees.test.ts`, remplace aussi `97` par le nouveau nombre de variantes. Puis lance `npm test` : il signale un coup illégal, une fin sur un coup adverse ou deux réponses différentes de ton camp dans la même position.

## Ajouter une ouverture

Ajoute-la dans `src/data/ouvertures.json` (avec `side` : `black` ou `white`, et au moins 4 idées), puis ses variantes dans `repertoire.json`. Son lieu se dessine dans `scripts/dessiner-lieux.mjs` : lance `node scripts/dessiner-lieux.mjs` pour produire `src/art/lieu-<id>.svg` et les zones de sa carte.

## Licences

Bibliothèques incluses dans l'application : React (MIT), chess.js (BSD-2-Clause), Workbox (MIT), Capacitor (MIT), AndroidX Core SplashScreen (Apache-2.0). Outils : `@capacitor/assets` (MIT), `sharp` (Apache-2.0).

**Pièces** : police Chess Merida d'Armando Hernandez Marroquin (1998, publiée en « freeware »), dans la version [Chess Merida Unicode](https://github.com/xeyownt/chess_merida_unicode) de Michaël Peeters (Unlicense). Les contours de cette version ont été convertis en SVG dans `src/data/pieces.json`. La version de Lichess, sous GPL, n'est pas utilisée.

**Exercices** : 1 000 puzzles de la [base de Lichess](https://database.lichess.org/#puzzles), placée dans le domaine public (CC0). `scripts/choisir-puzzles.mjs` refait la sélection.

**Sons** : 5 sons originaux en MP3 dans `public/sons/` (coup, prise, échec, erreur, réussite), sans licence à respecter. Ils sont chargés et décodés au premier toucher (Web Audio API), et gardés dans le cache hors connexion.

**Police** : Nunito, seule police de l'application (titres en 900, boutons, libellés et coups en 700, textes en 500), via `@fontsource/nunito`, sous-ensemble latin, sous licence SIL Open Font License 1.1. Elle est incluse dans l'application, rien n'est chargé depuis Internet. L'OFL autorise l'usage et la redistribution dans une application, y compris commerciale ; elle interdit seulement de vendre la police seule.

**Dessins** : le dragon Najdorf, les lieux de la Sicilian, de la King's Indian et de la Tactique, et les icônes viennent du kit de design « Mes ouvertures ». Le logo Dragonnet et le splash animé viennent de `logo-et-splash` (fichiers sources dans `assets/`). Les 8 autres lieux sont dessinés par `scripts/dessiner-lieux.mjs`, dans le même style. `node scripts/extraire-dessins.mjs kit-design-mes-ouvertures.html` les recopie tels quels dans `src/art/`, avec les décors des cartes (`src/art/cartes.json`).
