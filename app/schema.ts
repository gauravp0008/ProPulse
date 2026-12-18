import { z } from 'zod'
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/)
const day = z.string().date()
const pct = z.number().min(0).max(100)
const money = z.number().min(0).max(1e10)
const text = z.string().trim().min(1).max(200)
const item = z.object({
  id,
  title: text,
  owner: text,
  due: day,
  done: z.boolean(),
  kind: z.enum(['Task', 'Milestone', 'Risk']),
  closed: day.optional(),
})
const record = z.object({
  id,
  name: text,
  date: day,
  body: z.string().max(9000),
  file: z.boolean(),
  summary: z.string().max(800),
})
const snapshot = z.object({
  date: day,
  progress: pct,
  plan: pct,
  status: z.enum(['On track', 'At risk', 'Delayed']),
})
const project = z
  .object({
    id,
    name: text,
    location: text,
    manager: text,
    sector: text,
    start: day,
    due: day,
    progress: pct,
    plan: pct,
    budget: money.positive(),
    spent: money,
    delay: z.number().int().min(0).max(3650),
    note: z.string().max(600),
    items: z.array(item),
    docs: z.array(record),
    history: z.array(snapshot),
    updated: day,
    sample: z.boolean(),
  })
  .refine((p) => p.start <= p.due)
export const schema = z.object({
  projects: z.array(project),
  read: z.array(z.string().max(300)),
  name: text,
  team: text,
  role: z.enum(['Project Manager', 'Administrator', 'Stakeholder']),
})
export type Data = z.infer<typeof schema>
export type Project = z.infer<typeof project>
export type Item = z.infer<typeof item>
export type Doc = z.infer<typeof record>
export type Status = z.infer<typeof snapshot>['status']
export type Store = { version: number; data: Data; today: string }
