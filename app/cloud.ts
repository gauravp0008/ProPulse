// Optional. This module is loaded only if both public Supabase settings exist.
import { createClient } from '@supabase/supabase-js'
import { current, example } from './model'
import type { Data, Store } from './schema'
import { schema } from './schema'

export const client = createClient(
  import.meta.env.VITE_SUPABASE_URL.trim(),
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY.trim(),
)
const table = 'propulse_portfolios'
const bucket = client.storage.from('propulse-documents')
const conflict = 'This portfolio was updated elsewhere. Reload to see the new version before editing.'
export function accountStorage(userId: string) {
  async function read(): Promise<Store> {
    const result = await client
      .from(table)
      .select('version,content')
      .eq('owner_id', userId)
      .maybeSingle()
    if (result.error)
      throw new Error('Could not load your portfolio. Check your connection and Supabase setup.')
    const today = current()
    return result.data
      ? { version: result.data.version, today, data: schema.parse(result.data.content) }
      : { version: 0, today, data: example(today) }
  }
  async function save(previous: Store, data: Data, file?: { id: string; file: File }): Promise<Store> {
    const validated = schema.safeParse(data)
    if (!validated.success) throw new Error('Please check your dates and field values.')
    const content = validated.data
    const version = previous.version + 1
    const object = file ? userId + '/' + file.id : null
    if (object && file) {
      const upload = await bucket.upload(object, file.file, {
        upsert: false,
        contentType: 'application/octet-stream',
      })
      if (upload.error)
        throw new Error('Could not store the file. Check your connection and the 10 MB upload limit.')
    }
    const query =
      previous.version === 0
        ? client.from(table).insert({ owner_id: userId, version, content })
        : client
            .from(table)
            .update({ version, content })
            .eq('owner_id', userId)
            .eq('version', previous.version)
    const result = await query.select('version').maybeSingle()
    if (result.error || !result.data) {
      // Only discard the staged object on a definite conflict. For a network
      // interruption we cannot know whether the database committed the write.
      if (!result.error || result.error.code === '23505') {
        if (object) await bucket.remove([object])
        throw new Error(conflict)
      }
      throw new Error('Could not confirm the save. Reload before retrying.')
    }
    const keep = new Set(content.projects.flatMap((p) => p.docs.map((d) => d.id)))
    const dropped = previous.data.projects.flatMap((p) =>
      p.docs.filter((d) => d.file && !keep.has(d.id)).map((d) => userId + '/' + d.id),
    )
    if (dropped.length) {
      const response = await bucket.remove(dropped)
      if (response.error) console.warn('An unused file could not be removed from private storage.')
    }
    return { version, data: content, today: current() }
  }
  async function download(id: string, name: string) {
    const result = await bucket.download(userId + '/' + id)
    if (result.error || !result.data) throw new Error('Unable to download this document.')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(result.data)
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  }
  return { read, save, download }
}
