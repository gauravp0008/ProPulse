import type { Data, Project, Status } from './schema'
export const states: Status[] = ['On track', 'At risk', 'Delayed']
export const colors = ['#12b486', '#f7a417', '#f05460']
export const sectors = [
  'Roads',
  'Metro',
  'Bridges',
  'Water',
  'Railways',
  'Energy',
  'Buildings',
  'Airports',
  'Technology',
  'Other',
]
export function current() {
  return new Date(Date.now() + 19800000).toISOString().slice(0, 10)
}
export function shift(day: string, n: number) {
  return new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10)
}
export function days(start: string, end: string) {
  return Math.round((Date.parse(end) - Date.parse(start)) / 86400000)
}
export function fmt(day: string, year = true) {
  return new Date(day).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
    timeZone: 'UTC',
  })
}
export const cash = (x: number) =>
  x > 0 && x < 0.01
    ? '₹' + (x * 1e7).toLocaleString('en-IN', { maximumFractionDigits: 2 })
    : '₹' + x.toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' Cr'
export const uid = () => crypto.randomUUID()
// Estimate recent progress with a straight line fitted to dated observations.
// Include current input in place of today's saved entry for what-if comparisons.
export function pace(p: Project, today: string) {
  const points = p.history
    .filter((h) => h.date < today && days(h.date, today) <= 100)
    .map((h) => [days(today, h.date), h.progress])
  if (points.length < 2 || points[0][0] > -14 || p.progress === 100) return null
  points.push([0, p.progress])
  const x = points.reduce((s, t) => s + t[0], 0) / points.length
  const y = points.reduce((s, t) => s + t[1], 0) / points.length
  const rate =
    points.reduce((s, t) => s + (t[0] - x) * (t[1] - y), 0) /
    points.reduce((s, t) => s + (t[0] - x) ** 2, 0)
  if (rate <= 0) return { rate: 0, finish: null, slip: 0 }
  const left = Math.ceil((100 - p.progress) / rate)
  const finish = left <= 3650 ? shift(today, left) : null
  return { rate, finish, slip: finish ? Math.max(0, days(p.due, finish)) : 0 }
}
export function stats(p: Project, today: string) {
  const used = (p.spent / p.budget) * 100
  const gap = Math.max(0, p.plan - p.progress)
  const excess = Math.max(0, used - p.progress)
  const risks = p.items.filter((i) => i.kind === 'Risk' && !i.done)
  const late = p.items.filter((i) => !i.done && i.due < today)
  const delay = p.progress === 100 ? 0 : Math.max(p.delay, days(p.due, today), 0)
  const penalties = [
    Math.min(35, gap * 1.5),
    Math.min(30, excess * 1.4),
    delay ? Math.min(35, 20 + delay) : 0,
    Math.min(25, risks.length * 10 + late.length * 5),
  ]
  const score = Math.max(0, Math.round(100 - penalties.reduce((a, b) => a + b, 0)))
  const status: Status = delay
    ? 'Delayed'
    : score < 80 || used > 100 || gap >= 10 || excess >= 10 || late.length > 0 || risks.length > 0
      ? 'At risk'
      : 'On track'
  const duration = Math.max(1, days(p.start, p.due))
  const history = pace(p, today)
  const projectedDelay = Math.max(delay, Math.round((duration * gap) / 100), history?.slip || 0)
  const forecastCost = p.progress ? Math.max(p.spent, (p.spent / p.progress) * 100) : null
  const forecastDate = shift(p.due, projectedDelay)
  const reason = delay
    ? delay + (delay === 1 ? ' day' : ' days') + ' behind schedule'
    : used > 100
      ? 'Budget exceeded by ' + cash(p.spent - p.budget)
      : excess >= 10
        ? 'Spending leads progress by ' + Math.round(excess) + ' points'
        : gap >= 10
          ? 'Progress trails plan by ' + gap + ' points'
          : late.length
            ? late.length + ' overdue work item' + (late.length === 1 ? '' : 's')
            : risks.length
              ? risks[0].title
              : status === 'At risk'
                ? 'Combined schedule and cost pressure'
                : p.progress === 100
                  ? 'Project complete'
                  : 'Within monitoring thresholds'
  const actions: string[] = []
  if (late.length)
    actions.push('Ask ' + late[0].owner + ' to set a recovery date for “' + late[0].title + '”.')
  if (risks.length)
    actions.push(
      'Review “' + risks[0].title + '” with ' + risks[0].owner + ' before the next milestone.',
    )
  if (delay || gap >= 5 || (history?.slip || 0) > 0)
    actions.push(
      'Review the critical path with ' +
        p.manager +
        ' and reassign work to recover ' +
        Math.max(1, projectedDelay) +
        ' days.',
    )
  if (excess >= 5 || used > 100)
    actions.push('Audit the latest invoices and reprice the remaining work before approving new orders.')
  if (!actions.length)
    actions.push(
      p.progress === 100
        ? 'Confirm final costs and complete the handover.'
        : 'Confirm the next milestone with ' + p.manager + ' and update the progress report this week.',
    )
  return {
    score,
    status,
    history,
    reason,
    used,
    gap,
    excess,
    forecastCost,
    forecastDate,
    projectedDelay,
    risks,
    late,
    actions,
    penalties,
    delay,
  }
}
export function alertId(p: Project, today: string) {
  const m = stats(p, today)
  return [p.id, m.status, m.score, m.reason, p.updated].join('|').slice(0, 300)
}
export function saveHistory(p: Project, date: string): Project {
  const entry = { date, progress: p.progress, plan: p.plan, status: stats(p, date).status }
  return {
    ...p,
    updated: date,
    history: [...p.history.filter((h) => h.date !== date).slice(-399), entry],
  }
}
export const blank = (today: string): Project => ({
  id: 'new',
  name: '',
  manager: '',
  sector: 'Roads',
  location: '',
  budget: 0,
  spent: 0,
  start: today,
  due: shift(today, 180),
  progress: 0,
  plan: 0,
  delay: 0,
  note: '',
  items: [],
  docs: [],
  history: [],
  updated: today,
  sample: false,
})
export const mean = (v: number[]) => (v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0)
export function trend(projects: Project[], today: string, n: number) {
  return Array.from({ length: n }, (_, k) => {
    const d = new Date(today)
    const last = k === n - 1
    if (!last) {
      d.setUTCDate(1)
      d.setUTCMonth(d.getUTCMonth() - n + k + 2)
      d.setUTCDate(0)
    }
    const date = d.toISOString().slice(0, 10)
    const rows = projects.flatMap((p) => {
      const s = p.history.findLast((h) => h.date <= date)
      return last
        ? [{ progress: p.progress, plan: p.plan, status: stats(p, today).status }]
        : s
          ? [s]
          : []
    })
    return {
      date,
      label: d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }),
      count: rows.length,
      progress: mean(rows.map((x) => x.progress)),
      plan: mean(rows.map((x) => x.plan)),
      counts: [rows.length, ...states.map((s) => rows.filter((r) => r.status === s).length)],
    }
  })
}
export function example(today: string): Data {
  const rows: [string, string, number, number, number, number, number, number, string, number][] = [
    ['Mumbai Coastal Road', 'Mumbai, Maharashtra', 0, 78, 80, 1250, 947, 0, '', 95],
    [
      'Nagpur Metro Phase 2',
      'Nagpur, Maharashtra',
      1,
      62,
      74,
      820,
      572,
      0,
      'Track components awaiting clearance',
      125,
    ],
    [
      'Pune Ring Road',
      'Pune, Maharashtra',
      0,
      45,
      61,
      960,
      576,
      18,
      'Pending land acquisition in the western section',
      160,
    ],
    ['Delhi–Meerut Expressway', 'Delhi, Uttar Pradesh', 0, 91, 92, 1480, 1272, 0, '', 45],
    ['Bengaluru Water Supply', 'Bengaluru, Karnataka', 3, 54, 55, 370, 205, 0, '', 210],
    [
      'Kochi Metro Extension',
      'Kochi, Kerala',
      1,
      82,
      85,
      740,
      704,
      0,
      'Additional station fit-out costs',
      90,
    ],
    ['Chenab Bridge Approach', 'Reasi, Jammu & Kashmir', 2, 88, 90, 690, 603, 0, '', 72],
    ['Surat Solar Park', 'Surat, Gujarat', 5, 72, 76, 440, 298, 0, '', 135],
    [
      'Chennai Port Link',
      'Chennai, Tamil Nadu',
      0,
      57,
      72,
      895,
      677,
      12,
      'Delayed foundation approvals',
      120,
    ],
    ['Varanasi Smart City', 'Varanasi, Uttar Pradesh', 8, 64, 66, 195, 113, 0, '', 165],
    ['Ahmedabad Riverfront', 'Ahmedabad, Gujarat', 6, 77, 79, 320, 254, 0, '', 92],
    [
      'Jaipur Metro Corridor',
      'Jaipur, Rajasthan',
      1,
      48,
      58,
      1440,
      809,
      0,
      'Utility relocation behind plan',
      216,
    ],
    ['Navi Mumbai Airport Link', 'Navi Mumbai, Maharashtra', 7, 85, 86, 550, 451, 0, '', 70],
    ['Howrah Station Upgrade', 'Howrah, West Bengal', 4, 69, 72, 485, 289, 0, '', 185],
    ['Lucknow IT Park', 'Lucknow, Uttar Pradesh', 6, 61, 60, 282, 161, 0, '', 138],
    [
      'Hyderabad Outer Loop',
      'Hyderabad, Telangana',
      0,
      71,
      86,
      1060,
      856,
      9,
      'Supply delay for precast segments',
      85,
    ],
    ['Indore Smart Grid', 'Indore, Madhya Pradesh', 5, 59, 63, 185, 98, 0, '', 190],
    ['Patna River Bridge', 'Patna, Bihar', 2, 82, 85, 675, 490, 0, '', 78],
    [
      'Goa Airport Upgrade',
      'Mopa, Goa',
      7,
      39,
      51,
      364,
      142,
      0,
      'Drainage design awaiting sign-off',
      260,
    ],
    ['Bhopal Lake Restoration', 'Bhopal, Madhya Pradesh', 3, 48, 53, 128, 60, 0, '', 185],
    ['Vizag Freight Corridor', 'Visakhapatnam, Andhra Pradesh', 4, 77, 79, 690, 528, 0, '', 82],
    ['Kolhapur Bypass', 'Kolhapur, Maharashtra', 0, 54, 56, 340, 179, 0, '', 196],
    [
      'Noida Data Centre',
      'Noida, Uttar Pradesh',
      8,
      35,
      37,
      265,
      127,
      0,
      'Server procurement above estimate',
      245,
    ],
    ['Guwahati City Hospital', 'Guwahati, Assam', 6, 38, 40, 490, 153, 0, '', 248],
  ]
  const people = [
    'Aarav Mehta',
    'Priya Deshmukh',
    'Rohit Patil',
    'Aditya Singh',
    'Kavya Rao',
    'Ananya Nair',
    'Kabir Verma',
    'Riya Shah',
  ]
  const monthly = [
    [10, 4, 4, 2],
    [12, 6, 3, 3],
    [12, 5, 3, 4],
    [12, 5, 5, 2],
    [15, 8, 4, 3],
    [17, 10, 3, 4],
    [17, 9, 5, 3],
    [18, 10, 6, 2],
    [21, 13, 4, 4],
    [21, 12, 4, 5],
    [22, 13, 7, 2],
    [24, 16, 5, 3],
  ]
  const projects = rows.map(
    ([name, location, s, progress, plan, budget, spent, delay, note, end], i) => {
      const manager = people[i % people.length],
        id = 'sample' + i
      const p: Project = {
        ...blank(today),
        name,
        location,
        sector: sectors[s],
        id,
        progress,
        plan,
        budget,
        spent,
        delay,
        note,
        manager,
        sample: true,
        start: shift(today, -400 + i * 4),
        due: shift(today, end),
        updated: shift(today, -i % 10),
        items: [
          {
            id: id + 'a',
            title: 'Approve detailed design',
            kind: 'Milestone',
            owner: manager,
            done: true,
            due: shift(today, -60),
            closed: shift(today, -60),
          },
          {
            id: id + 'b',
            title: [
              'Verify contractor invoices',
              'Confirm materials delivery',
              'Review site inspection',
              'Update safety checklist',
            ][i % 4],
            kind: 'Task',
            owner: people[(i + 1) % 8],
            done: false,
            due: shift(today, 2 + (i % 12)),
          },
          {
            id: id + 'c',
            title: 'Complete next phase inspection',
            kind: 'Milestone',
            owner: manager,
            done: false,
            due: shift(today, 21 + i),
          },
        ],
      }
      if (note)
        p.items.push({
          id: id + 'r',
          title: note,
          kind: 'Risk',
          owner: manager,
          done: false,
          due: shift(today, 4 + (i % 4)),
        })
      if (i < 8)
        p.docs.push({
          id: id + 'd',
          name: 'Site progress report.txt',
          date: p.updated,
          file: false,
          summary: progress + '% complete · ' + cash(spent) + ' spent',
          body:
            name +
            '\nProgress: ' +
            progress +
            '%\nPlanned: ' +
            plan +
            '%\nExpenditure: ' +
            cash(spent) +
            '\nDelay: ' +
            delay +
            ' days\n' +
            (note ? 'Issue: ' + note : 'Inspection and review on schedule.'),
        })
      monthly.slice(0, -1).forEach(([num, on, risk], k) => {
        const d = new Date(today)
        d.setUTCDate(1)
        d.setUTCMonth(d.getUTCMonth() - 10 + k)
        d.setUTCDate(0)
        if (i < num) {
          const r = (i + 3 * k) % num
          p.history.push({
            date: d.toISOString().slice(0, 10),
            progress: Math.round(
              progress * [0.01, 0.04, 0.07, 0.09, 0.12, 0.16, 0.21, 0.4, 0.49, 0.75, 0.81][k],
            ),
            plan: Math.round(
              plan * [0.02, 0.06, 0.09, 0.12, 0.17, 0.22, 0.31, 0.44, 0.64, 0.79, 0.91][k],
            ),
            status: r < on ? 'On track' : r < on + risk ? 'At risk' : 'Delayed',
          })
        }
      })
      return saveHistory(p, p.updated)
    },
  )
  return {
    name: 'Rohan Sharma',
    team: 'Team Yukti',
    role: 'Project Manager',
    projects,
    read: projects
      .filter((p, i) => i > 5 && stats(p, today).status !== 'On track')
      .map((p) => alertId(p, today)),
  }
}
