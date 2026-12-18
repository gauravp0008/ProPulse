import assert from 'node:assert/strict'
import { stats, example, trend, blank, shift, saveHistory, pace } from '../app/model.ts'
import { schema } from '../app/schema.ts'
import { extract } from '../app/reader.ts'
const day = '2026-12-17'
const data = example(day)
assert(schema.safeParse(data).success)
assert.deepEqual(trend(data.projects, day, 6).at(-1).counts, [24, 16, 5, 3])
const item = {
  id: 'test',
  title: 'Site review',
  kind: 'Risk',
  done: false,
  due: '2026-12-15',
  owner: 'Team',
}
const p = { ...blank(day), budget: 100, spent: 60, progress: 60, plan: 60 }
assert.equal(stats(p, day).score, 100)
assert.equal(stats({ ...p, items: [item] }, day).status, 'At risk')
assert.equal(stats({ ...p, items: [item] }, day).score, 85)
assert.equal(stats({ ...p, delay: 8 }, day).status, 'Delayed')
assert.equal(stats({ ...p, spent: 107, progress: 100 }, day).status, 'At risk')
assert.equal(stats({ ...p, progress: 0 }, day).forecastCost, null)
assert.equal(
  stats({ ...p, delay: 30, spent: 150, progress: 12, items: [item, item, item] }, day).score,
  0,
)
assert.equal(shift(day, 15), '2027-01-01')
const withHistory = [-40, -20, 0].reduce(
  (record, t) => saveHistory({ ...record, progress: 60 + t }, shift(day, t)),
  p,
)
assert.equal(pace(withHistory, day).finish, shift(day, 40))
assert.equal(saveHistory(withHistory, day).history.length, 3)
assert.deepEqual(
  extract(
    'Progress: 68%\nExpenditure: ₹240 Cr\nDelay: 6 days\nIssue: Steel delivery pending.\nCost impact: ₹8 lakh',
  ),
  { progress: '68', spent: '240', delay: '6', issue: 'Steel delivery pending', impact: '0.08' },
)
assert.equal(extract('Spent: Rs. 50,00,000').spent, '0.5')
assert.equal(extract('Report with no figures').progress, '')
console.log('Validated project records, statuses, health, forecasts, history and document parsing.')
