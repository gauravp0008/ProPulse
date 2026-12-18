import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import { saveGuest, readGuest } from '../app/guest.ts'
import { current, example } from '../app/model.ts'

const today = current()
const initial = { version: 0, today, data: example(today) }
assert.equal(await readGuest(), null)
const edited = structuredClone(initial.data)
edited.team = 'Guest test'
const report = {
  id: 'fixture',
  name: 'site.txt',
  date: today,
  body: 'Progress: 32%',
  file: true,
  summary: '32% complete',
}
edited.projects[0].docs.push(report)
const file = new File([report.body], report.name, { type: 'text/plain' })
const saved = await saveGuest(initial, edited, { id: report.id, file })
assert.equal(saved.version, 1)
assert.deepEqual((await readGuest()).data, edited)
await assert.rejects(saveGuest(initial, initial.data), /changed in another tab/)
const invalid = structuredClone(edited)
invalid.projects[0].progress = 125
await assert.rejects(saveGuest(saved, invalid), /dates and field values/)
assert.equal((await readGuest()).version, 1)
async function hasFile(id) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('propulse-guest')
    request.onsuccess = () => {
      const db = request.result
      const count = db
        .transaction('records')
        .objectStore('records')
        .count('file/' + id)
      count.onsuccess = () => {
        db.close()
        resolve(count.result)
      }
      count.onerror = () => reject(count.error)
    }
    request.onerror = () => reject(request.error)
  })
}
assert.equal(await hasFile(report.id), 1)
await saveGuest(saved, initial.data)
assert.equal(await hasFile(report.id), 0)
assert.equal((await readGuest()).version, 2)
console.log('Validated guest persistence, input validation, version conflicts and file cleanup.')
