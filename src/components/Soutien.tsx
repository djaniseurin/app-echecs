import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'
import { version } from '../../package.json'

const KOFI = 'https://ko-fi.com/djaniseurin'

/** Le logo de l'application, celui de l'icône : déjà dans le cache hors connexion. */
const Logo = () => <img className="logo" src="./icone-192.png" alt="" width="36" height="36" />

/**
 * Haut des réglages : le nom, la version et le don sur Ko-fi.
 * Le lien s'ouvre hors de l'application : dans le navigateur sur Android, dans un nouvel onglet sur le web.
 */
export function Soutien() {
  const content = (
    <>
      <Logo />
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
