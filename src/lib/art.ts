// Tous les dessins du kit (src/art/*.svg), réunis dans une seule planche cachée.
// Chaque dessin s'affiche ensuite avec <use href="#identifiant">, ce qui garde les identifiants des dégradés.
const files = import.meta.glob('../art/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
export const SPRITE = Object.values(files).join('')
