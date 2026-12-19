import { useEffect, useRef, useState } from 'react'
import { Dragon, Icon, type IconName } from '../components/art'
import { Soutien } from '../components/Soutien'
import { Header, plural } from '../components/ui'
import { exportProgress, importProgress } from '../lib/backup'
import { toDay } from '../lib/dates'
import { emptyProgress, type Progress } from '../lib/progress'
import { openings } from '../lib/repertoire'
import { STAGES, masteredTotal, ordinal } from '../lib/stage'
import { changeProgress, changeSettings, getState, useStore, type Settings as SettingsData } from '../lib/store'

const THEMES: [SettingsData['theme'], string, IconName?][] = [
  ['auto', 'Automatique'],
  ['light', 'Clair', 'sun'],
  ['dark', 'Sombre', 'moon'],
]

async function saveFile(text: string, name: string) {
  const file = new File([text], name, { type: 'application/json' })
  // Sur téléphone, la feuille de partage permet de choisir où ranger le fichier.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (error) {
      if ((error as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

type Question = { title: string; text: string; confirm: string; action: () => Promise<void> }

export function Settings() {
  const { settings, progress } = useStore()
  const [message, setMessage] = useState<{ text: string; bad?: boolean }>()
  const [question, setQuestion] = useState<Question>()
  const [persisted, setPersisted] = useState<boolean>()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted, () => {})
  }, [])
  useEffect(() => {
    if (question) dialog.current?.showModal()
  }, [question])

  const count = (p: Progress) =>
    `${plural(Object.keys(p.variants).length, 'variante')} et ${plural(Object.keys(p.puzzles).length, 'exercice')}`
  const report = (ok: string) =>
    setMessage(getState().saveFailed ? { text: "L'enregistrement a échoué sur ce téléphone.", bad: true } : { text: ok })

  async function readFile(file: File) {
    setMessage(undefined)
    try {
      const imported = importProgress(await file.text())
      setQuestion({
        title: 'Importer cette progression ?',
        text: `Le fichier contient ${count(imported)}. Il remplacera ta progression actuelle (${count(progress)}).`,
        confirm: 'Importer',
        action: async () => {
          await changeProgress(() => imported)
          report('Progression importée.')
        },
      })
    } catch (error) {
      setMessage({ text: (error as Error).message, bad: true })
    }
  }

  return (
    <div className="screen">
      <Header title="Réglages" parent="/" />
      <main className="settings">
        <Growth progress={progress} />
        <section>
          <fieldset>
            <legend><h2>Ouvertures à travailler</h2></legend>
            <p className="note">Les nouvelles variantes viennent de ces ouvertures, une ouverture après l'autre. Tes révisions continuent pour toutes les autres.</p>
            <div className="cases">
              {[
                { title: 'Noirs contre 1.e4', list: openings.filter((o) => o.side === 'b' && o.against === '1.e4') },
                { title: 'Noirs contre 1.d4', list: openings.filter((o) => o.side === 'b' && o.against === '1.d4') },
                { title: 'Avec les blancs', list: openings.filter((o) => o.side === 'w') },
              ].map(({ title, list }) => (
                <div key={title} role="group" aria-label={title}>
                  <p className="case groupe-titre" aria-hidden="true">{title}</p>
                  {list.map((o) => (
                    <label key={o.id} className="case">
                      <input
                        type="checkbox"
                        checked={settings.openings.includes(o.id)}
                        onChange={(e) =>
                          changeSettings({
                            openings: e.target.checked
                              ? openings.map((x) => x.id).filter((id) => id === o.id || settings.openings.includes(id))
                              : settings.openings.filter((id) => id !== o.id),
                          })
                        }
                      />
                      <span>{o.name}</span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
          </fieldset>
        </section>
        <section>
          <fieldset>
            <legend><h2>Nouvelles variantes par jour</h2></legend>
            <div className="segments">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n}>
                  <input
                    type="radio"
                    name="par-jour"
                    checked={settings.newPerDay === n}
                    aria-label={n > 1 ? `${n} nouvelles variantes par jour` : '1 nouvelle variante par jour'}
                    onChange={() => changeSettings({ newPerDay: n })}
                  />
                  <span>{n}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>
        <section>
          <fieldset>
            <legend><h2>Thème</h2></legend>
            <div className="segments">
              {THEMES.map(([value, label, icon]) => (
                <label key={value}>
                  <input type="radio" name="theme" checked={settings.theme === value} onChange={() => changeSettings({ theme: value })} />
                  <span>{icon && <Icon name={icon} />}{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section>
          <label className="switch">
            <Icon name={settings.sound ? 'sound' : 'mute'} />
            <span>Son</span>
            <input type="checkbox" role="switch" checked={settings.sound} onChange={(e) => changeSettings({ sound: e.target.checked })} />
          </label>
          <label className="switch">
            <Icon name="vibrate" />
            <span>Vibrations</span>
            <input type="checkbox" role="switch" checked={settings.vibrate} onChange={(e) => changeSettings({ vibrate: e.target.checked })} />
          </label>
        </section>

        <section>
          <h2>Ma progression</h2>
          <p className="note">
            Elle reste sur ce téléphone. Exporte-la de temps en temps pour en garder une copie.
            {persisted === false && " Le navigateur n'a pas garanti de la conserver si la mémoire est pleine."}
          </p>
          <button
            type="button"
            className="ligne"
            onClick={() => saveFile(exportProgress(progress), `ouvertures-echecs-${toDay()}.json`)}
          >
            <Icon name="save" />
            Exporter ma progression
          </button>
          <button type="button" className="ligne" onClick={() => input.current?.click()}>
            <Icon name="restore" />
            Importer un fichier
          </button>
          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void readFile(file)
            }}
          />
          <button
            type="button"
            className="ligne danger"
            onClick={() => {
              setMessage(undefined)
              setQuestion({
                title: 'Effacer ta progression ?',
                text: `Tes niveaux, tes dates, tes exercices et tes jours d'affilée seront perdus (${count(progress)}). Seul un fichier exporté permet de les retrouver.`,
                confirm: 'Effacer',
                action: async () => {
                  await changeProgress(emptyProgress)
                  report('Progression effacée.')
                },
              })
            }}
          >
            <Icon name="trash" />
            Effacer ma progression
          </button>
          <p role="status" className={message?.bad ? 'status bad' : 'status'}>{message?.text}</p>
        </section>

        <Soutien />
      </main>

      <dialog ref={dialog} onClose={() => setQuestion(undefined)} aria-labelledby="question">
        <h2 id="question">{question?.title}</h2>
        <p>{question?.text}</p>
        <div className="row">
          <button type="button" className="button" onClick={() => dialog.current?.close()}>Annuler</button>
          <button
            type="button"
            className="button primary"
            onClick={() => {
              void question?.action()
              dialog.current?.close()
            }}
          >
            {question?.confirm}
          </button>
        </div>
      </dialog>
    </div>
  )
}

/** Le stade du dragon et ce qui manque pour le suivant. */
function Growth({ progress }: { progress: Progress }) {
  const stage = progress.stage
  const mastered = masteredTotal(progress)
  const next = STAGES[stage + 1]
  const bar = next ? Math.min(100, (mastered / next.at) * 100) : 100
  const done = mastered > 1 ? `${mastered} variantes maîtrisées.` : `${mastered} variante maîtrisée.`
  return (
    <section className="grandir">
      <Dragon stage={stage} width={104} />
      <div>
        <b>{STAGES[stage].name}</b>
        <small>
          {done} {next ? `Il grandira à la ${ordinal(next.at)}.` : 'Il a fini de grandir.'}
        </small>
        <span className="bar" aria-hidden="true">
          <i style={{ width: `${bar}%` }} />
        </span>
      </div>
    </section>
  )
}
