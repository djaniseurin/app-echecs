import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'
import { version } from '../../package.json'

const KOFI = 'https://ko-fi.com/djaniseurin'

/** La tête de Najdorf bébé, cadrée dans son dessin entier. */
const Tete = () => (
  <svg className="tete" viewBox="54 54 88 76" aria-hidden="true">
    <use href="#dragon-bebe-bravo" width="200" height="200" />
  </svg>
)

/**
 * Bas des réglages : le nom, la version et le don sur Ko-fi.
 * Le lien s'ouvre hors de l'application : dans le navigateur sur Android, dans un nouvel onglet sur le web.
 */
export function Soutien() {
  const content = (
    <>
      <Tete />
      Soutenir Dragonnet 🐉
    </>
  )
  return (
    <section className="soutien">
      <h2>Dragonnet</h2>
      <p className="note">Version {version}</p>
      {Capacitor.isNativePlatform() ? (
        <button type="button" className="button fort" onClick={() => void Browser.open({ url: KOFI })}>
          {content}
        </button>
      ) : (
        <a className="button fort" href={KOFI} target="_blank" rel="noopener noreferrer">
          {content}
        </a>
      )}
      <p className="note">Dragonnet est gratuite et sans pub. Si elle t'aide, tu peux m'offrir un petit don.</p>
    </section>
  )
}
