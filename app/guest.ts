// Anonymous visitors share neither a server-side portfolio nor an upload bucket.
// IndexedDB keeps their demo edits and files in their own browser.
import { current } from './model.ts'
import type { Data, Store } from './schema.ts'
import { schema } from './schema.ts'

let connection: Promise<IDBDatabase> | undefined
function openLocal() {
  return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('propulse-guest', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('records')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  }))
}
async function get<T>(key: string) {
  const db = await openLocal()
  return new Promise<T | undefined>((resolve, reject) => {
    const req = db.transaction('records', 'readonly').objectStore('records').get(key)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export async function readGuest(): Promise<Store | null> {
  const row = await get<Store>('portfolio')
  if (!row) return null
  return { ...row, today: current(), data: schema.parse(row.data) }
}
export async function saveGuest(
  store: Store,
  data: Data,
  attachment?: { id: string; file: File },
): Promise<Store> {
  const checked = schema.safeParse(data)
  if (!checked.success) throw Error('Please check the dates and field values.')
  const next = { version: store.version + 1, today: current(), data: checked.data }
  const db = await openLocal()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('records', 'readwrite')
    const records = tx.objectStore('records')
    const query = records.get('portfolio')
    let conflict = false
    query.onsuccess = () => {
      if ((query.result?.version ?? 0) !== store.version) {
        conflict = true
        tx.abort()
        return
      }
      const keep = new Set(data.projects.flatMap((p) => p.docs.map((d) => d.id)))
      for (const p of store.data.projects)
        for (const doc of p.docs) if (doc.file && !keep.has(doc.id)) records.delete('file/' + doc.id)
      if (attachment) records.put(attachment.file, 'file/' + attachment.id)
      records.put(next, 'portfolio')
    }
    tx.oncomplete = () => resolve(next)
    tx.onabort = () =>
      reject(
        Error(
          conflict
            ? 'This guest workspace changed in another tab. Reload before saving again.'
            : 'Unable to save in this browser. Check your available storage.',
        ),
      )
  })
}
export async function downloadGuest(id: string, name: string) {
  const file = await get<Blob>('file/' + id)
  if (!file) throw Error('File unavailable in this browser.')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 4000)
}
