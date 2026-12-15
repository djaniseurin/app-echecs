// Même origine que d'autres sites de djaniseurin.github.io : ce nom doit rester unique.
const DB_NAME = 'ouvertures-echecs-entrainement'
const STORE = 'donnees'

let opening: Promise<IDBDatabase> | undefined

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => {
      const db = request.result
      // iOS peut couper la connexion en arrière-plan : on la rouvrira à la demande.
      db.onclose = () => (opening = undefined)
      db.onversionchange = () => {
        db.close()
        opening = undefined
      }
      resolve(db)
    }
    request.onerror = () => reject(request.error)
  }).catch((error) => {
    opening = undefined
    throw error
  })
  return opening
}

export async function read<T>(key: string): Promise<T | undefined> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(key)
    request.onsuccess = () => resolve(request.result as T | undefined)
    request.onerror = () => reject(request.error)
  })
}

/** Lit, modifie et écrit dans une seule transaction, pour ne rien perdre entre deux onglets. */
export async function update<T>(key: string, fallback: T, change: (value: T) => T): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    let next: T
    const request = store.get(key)
    request.onsuccess = () => {
      next = change((request.result as T | undefined) ?? fallback)
      store.put(next, key)
    }
    tx.oncomplete = () => resolve(next)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}
