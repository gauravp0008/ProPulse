import {
  CheckCheck,
  ChevronRight,
  Clock3,
  FileDown,
  Info,
  Printer,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'
import { useState } from 'react'
import { Select } from './charts'
import { Badge, Empty, Heading, ProjectName, ProjectTable, Score, useApp } from './context'
import { alertId, cash, fmt, mean, shift, stats } from './model'
import type { Project } from './schema'

export function Alerts({ compact = false }: { compact?: boolean }) {
  const { data, go, save, busy, today } = useApp()
  const [filter, setFilter] = useState('All alerts')
  const alerts = data.projects
    .filter((p) => stats(p, today).status !== 'On track')
    .sort((a, b) => b.updated.localeCompare(a.updated))
  const unread = alerts.filter((p) => !data.read.includes(alertId(p, today)))
  const shown = compact ? alerts.slice(0, 3) : filter === 'Unread' ? unread : alerts
  const read = (list: Project[]) =>
    save(
      { read: [...new Set([...data.read, ...list.map((p) => alertId(p, today))])].slice(-400) },
      'Alerts marked as read',
    )
  const choose = async (p: Project) => {
    if (unread.includes(p) && data.role !== 'Stakeholder') await read([p])
    go('Project', p)
  }
  const action = (
    <button className="link" onClick={() => go('Alerts')}>
      View all
    </button>
  )
  return (
    <>
      {!compact && (
        <Heading title="Alerts" sub="Current risks, schedule slips and budget warnings.">
          {data.role !== 'Stakeholder' && (
            <button className="btn" disabled={busy || !unread.length} onClick={() => read(unread)}>
              <CheckCheck size={17} />
              Mark all as read
            </button>
          )}
        </Heading>
      )}
      <section className="panel">
        <div className="section-heading padded">
          <h2>{compact ? 'Recent alerts' : unread.length + ' unread'}</h2>
          {compact ? (
            action
          ) : (
            <Select
              label="Alert filter"
              value={filter}
              onChange={setFilter}
              options={['All alerts', 'Unread']}
            />
          )}
        </div>
        {!shown.length ? (
          <Empty>No active {filter === 'Unread' ? 'unread ' : ''}alerts.</Empty>
        ) : (
          shown.map((p) => {
            const s = stats(p, today),
              delay = s.status === 'Delayed'
            return (
              <button className="alert-row" key={p.id} onClick={() => choose(p)}>
                <span className={'square kind' + (delay ? 3 : 2)}>
                  {delay ? <Clock3 size={20} /> : <TriangleAlert size={20} />}
                </span>
                <div className="col">
                  <b>{p.name}</b>
                  <span>{s.reason}</span>
                </div>
                <small>{fmt(p.updated)}</small>
                {unread.includes(p) && <i />}
                <ChevronRight size={17} />
              </button>
            )
          })
        )}
      </section>
    </>
  )
}
export function Risks() {
  const { data, go, today, open } = useApp()
  const [filter, setFilter] = useState('Needs attention')
  const rows = data.projects
    .map((p) => ({ p, s: stats(p, today) }))
    .filter(
      ({ s }) =>
        filter === 'All projects' ||
        (filter === 'Needs attention'
          ? s.status !== 'On track'
          : filter === 'Cost pressure'
            ? s.excess >= 10 || s.used > 100
            : s.projectedDelay > 0),
    )
    .sort((a, b) => a.s.score - b.s.score)
  return (
    <>
      <Heading title="Risk analysis" sub="Review early warnings and compare projected outcomes.">
        <button className="btn" onClick={() => open({ kind: 'explain' })}>
          <Info size={17} />
          Scoring guide
        </button>
      </Heading>
      <section className="panel">
        <div className="section-heading padded">
          <h2>{rows.length} projects</h2>
          <Select
            label="Risk type"
            value={filter}
            onChange={setFilter}
            options={['Needs attention', 'Cost pressure', 'Schedule slippage', 'All projects']}
          />
        </div>
        {rows.length ? (
          rows.map(({ p, s }) => (
            <article className="risk-block" key={p.id}>
              <div className="section-heading">
                <button className="text-left" onClick={() => go('Project', p)}>
                  <ProjectName p={p} />
                </button>
                <div className="actions">
                  <Badge s={s.status} />
                  <Score v={s.score} />
                </div>
              </div>
              <div className="risk-details">
                <span>
                  <small>Primary signal</small>
                  {s.reason}
                </span>
                <span>
                  <small>Estimated finish</small>
                  {fmt(s.forecastDate)}
                </span>
                <span>
                  <small>Projected cost</small>
                  {s.forecastCost === null ? 'Awaiting progress' : cash(s.forecastCost)}
                </span>
                <button className="btn" onClick={() => go('What-if simulator', p)}>
                  <SlidersHorizontal size={15} />
                  Simulate
                </button>
              </div>
              <div className="notice">
                <span>{s.actions[0]}</span>
                <button className="link" onClick={() => go('Project', p)}>
                  Review actions
                </button>
              </div>
            </article>
          ))
        ) : (
          <Empty>No projects meet this condition.</Empty>
        )}
      </section>
    </>
  )
}
function ChooseProject({ p, set }: { p?: Project; set: (id: string) => void }) {
  const { data } = useApp()
  return (
    <Select
      label="Choose project"
      value={p?.id || ''}
      options={data.projects.map((x) => [x.id, x.name])}
      onChange={set}
    />
  )
}
export function Simulator({ initial }: { initial?: Project }) {
  const { data } = useApp()
  const [id, setId] = useState(
    initial?.id || data.projects.find((p) => p.delay)?.id || data.projects[0]?.id,
  )
  const p = data.projects.find((p) => p.id === id) || data.projects[0]
  return (
    <>
      <Heading
        title="What-if simulator"
        sub="Compare a scenario with the current plan. Changes here do not update the project."
      >
        {p && <ChooseProject p={p} set={setId} />}
      </Heading>
      {p ? <Scenario key={p.id} p={p} /> : <Empty>Add a project to test a scenario.</Empty>}
    </>
  )
}
function Scenario({ p }: { p: Project }) {
  const { today, go, open } = useApp()
  const [progress, progressSet] = useState(p.progress),
    [spent, spentSet] = useState(p.spent),
    [delay, delaySet] = useState(p.delay),
    [budget, budgetSet] = useState(p.budget)
  const alt = { ...p, progress, spent, delay, budget }
  const a = stats(p, today),
    b = stats(alt, today)
  const reset = () => {
    progressSet(p.progress)
    spentSet(p.spent)
    delaySet(p.delay)
    budgetSet(p.budget)
  }
  function slider(label: string, v: number, max: number, set: (x: number) => void, currency = false) {
    return (
      <label className="slider">
        <span>
          {label}
          <b>{currency ? cash(v) : v + (label === 'Progress' ? '%' : ' days')}</b>
        </span>
        <input
          type="range"
          min={label === 'Approved budget' ? p.budget * 0.25 : 0}
          max={max}
          step={currency ? 'any' : 1}
          value={v}
          onChange={(e) => set(currency ? Number((+e.target.value).toFixed(6)) : +e.target.value)}
        />
      </label>
    )
  }
  return (
    <>
      <div className="two">
        <section className="panel block stack">
          <div className="section-heading">
            <h2>Scenario inputs</h2>
            <button className="link" onClick={reset}>
              <RotateCcw size={14} />
              Reset
            </button>
          </div>
          {slider('Progress', progress, 100, progressSet)}
          {slider('Total spending', spent, Math.max(p.budget * 2, p.spent * 1.5), spentSet, true)}
          {slider('Approved budget', budget, p.budget * 2, budgetSet, true)}
          {slider('Reported delay', delay, Math.max(90, p.delay * 2), delaySet)}
        </section>
        <section className="panel block">
          <div className="section-heading">
            <h2>Estimated impact</h2>
            <button className="icon-btn" onClick={() => open({ kind: 'explain' })} title="Scoring guide">
              <Info size={18} />
            </button>
          </div>
          <div className="table-wrap">
            <table className="comparison">
              <thead>
                <tr>
                  <th>Measure</th>
                  <th>Current</th>
                  <th>Scenario</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Health</td>
                  <td>
                    <Score v={a.score} />
                  </td>
                  <td>
                    <Score v={b.score} />
                  </td>
                </tr>
                <tr>
                  <td>Status</td>
                  <td>
                    <Badge s={a.status} />
                  </td>
                  <td>
                    <Badge s={b.status} />
                  </td>
                </tr>
                <tr>
                  <td>Finish</td>
                  <td>{fmt(a.forecastDate)}</td>
                  <td>{fmt(b.forecastDate)}</td>
                </tr>
                <tr>
                  <td>Spend</td>
                  <td>{Math.round(a.used)}%</td>
                  <td>{Math.round(b.used)}%</td>
                </tr>
                <tr>
                  <td>Cost at finish</td>
                  <td>{a.forecastCost === null ? '—' : cash(a.forecastCost)}</td>
                  <td>{b.forecastCost === null ? '—' : cash(b.forecastCost)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <button className="link" onClick={() => go('Project', p)}>
            Open current project
          </button>
        </section>
      </div>
      <section className="panel block stack">
        <h2>Scenario recommendations</h2>
        {b.actions.map((s) => (
          <p key={s}>{s}</p>
        ))}
        <small>
          These estimates assume the same spending rate per point of progress. Existing open risks and
          overdue items still affect the score.
        </small>
      </section>
    </>
  )
}
export function downloadCsv(projects: Project[], today: string) {
  const lines = [
    [
      'Project',
      'Location',
      'Manager',
      'Status',
      'Progress %',
      'Plan %',
      'Budget INR Cr',
      'Spent INR Cr',
      'Health score',
      'Due date',
      'Estimated finish',
      'Estimated cost INR Cr',
      'Primary signal',
      'Recommended action',
    ],
    ...projects.map((p) => {
      const s = stats(p, today)
      return [
        p.name,
        p.location,
        p.manager,
        s.status,
        p.progress,
        p.plan,
        p.budget,
        p.spent,
        s.score,
        p.due,
        s.forecastDate,
        s.forecastCost?.toFixed(4) ?? '',
        s.reason,
        s.actions.join(' '),
      ]
    }),
  ]
  const text = lines
    .map((r) =>
      r
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^(\s*[=+@-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8;' }))
  a.download = 'ProPulse-' + today + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
export function Reports() {
  const { data, today } = useApp()
  const [id, setId] = useState('all')
  const list = data.projects.filter((x) => id === 'all' || id === x.id)
  const alerts = list.filter((p) => stats(p, today).status !== 'On track')
  const since = shift(today, -6),
    until = shift(today, 7)
  const items = list.flatMap((p) => p.items.map((t) => ({ p, t })))
  const done = items.filter(({ t }) => t.done && t.closed && t.closed >= since)
  const soon = items
    .filter(({ t }) => !t.done && t.due <= until)
    .sort((a, b) => a.t.due.localeCompare(b.t.due))
  const total = list.reduce((v, p) => v + p.budget, 0),
    spent = list.reduce((v, p) => v + p.spent, 0)
  return (
    <>
      <Heading title="Weekly report" sub={data.team + ' · ' + fmt(since) + ' – ' + fmt(today)}>
        <Select
          label="Report scope"
          value={id}
          options={[
            ['all', 'All projects'],
            ...data.projects.map((p) => [p.id, p.name] as [string, string]),
          ]}
          onChange={setId}
        />
        <button className="btn" onClick={() => downloadCsv(list, today)}>
          <FileDown size={16} />
          Export CSV
        </button>
        <button className="btn primary" onClick={() => window.print()}>
          <Printer size={16} />
          Print / Save PDF
        </button>
      </Heading>
      <section className="panel block stack">
        <h2>{id === 'all' ? 'Portfolio summary' : list[0]?.name}</h2>
        <p>
          {list.length} projects · {list.filter((p) => p.updated >= since).length} updated this week ·{' '}
          {done.length} work items completed · {alerts.length} requiring attention
        </p>
        <p>
          Average progress is {mean(list.map((p) => p.progress))}% against a plan of{' '}
          {mean(list.map((p) => p.plan))}%. Spending totals {cash(spent)} of {cash(total)} approved.
        </p>
        {list.some((x) => x.sample) && <small>This report includes sample data.</small>}
      </section>
      <section className="panel">
        <h2 className="padded">Project performance</h2>
        <ProjectTable list={list} />
      </section>
      <section className="panel block">
        <h2>Risk summary & next steps</h2>
        {alerts.length ? (
          alerts.map((p) => (
            <div className="report-item" key={p.id}>
              <b>
                {p.name} · {stats(p, today).reason}
              </b>
              <p>{stats(p, today).actions[0]}</p>
            </div>
          ))
        ) : (
          <Empty>No active warnings</Empty>
        )}
      </section>
      {[done, soon].map((set, i) => (
        <section className="panel block" key={i}>
          <h2>{i ? 'Due through ' + fmt(until) : 'Completed this week'}</h2>
          {set.length ? (
            set.map(({ p, t }) => (
              <div className="report-item row" key={t.id}>
                <b>{p.name}</b>
                <span>{t.title}</span>
                <small>
                  {t.owner} · {fmt(i ? t.due : t.closed!)}
                </small>
              </div>
            ))
          ) : (
            <Empty>No items in this period.</Empty>
          )}
        </section>
      ))}
    </>
  )
}
export function Assistant() {
  const { data, today, go } = useApp()
  const [q, setQ] = useState(''),
    [questions, ask] = useState<string[]>([])
  const suggestions = [
    'Which projects are delayed?',
    'Show budget risks',
    'What is due this week?',
    'Which project needs attention first?',
  ]
  function answer(query: string) {
    const text = query.toLowerCase()
    const ps = data.projects
      .map((p) => ({ p, s: stats(p, today) }))
      .sort((a, b) => a.s.score - b.s.score)
    const matched = ps.filter(
      ({ p }) =>
        text.includes(p.name.toLowerCase()) ||
        p.name
          .toLowerCase()
          .split(/\s+/)
          .some((w) => w.length >= 4 && text.includes(w)),
    )
    const budget = /budget|cost|spend|spent|overrun/.test(text),
      late = /delay|late|behind/.test(text),
      due = /due|task|milestone|week/.test(text)
    const attention = /attention|worst|first|lowest|priority/.test(text)
    const list = matched.length
      ? matched
      : budget
        ? ps.filter((x) => x.s.excess >= 10 || x.s.used > 100)
        : late
          ? ps.filter((x) => x.s.delay)
          : due
            ? ps.filter((x) => x.p.items.some((t) => !t.done && t.due <= shift(today, 7)))
            : attention
              ? ps.slice(0, 1)
              : /risk|health|recommend/.test(text)
                ? ps.filter((x) => x.s.status !== 'On track')
                : /all|portfolio|progress|summary|project/.test(text)
                  ? ps
                  : null
    if (!list)
      return (
        <p>Try a project name or ask about delays, budget risks, upcoming tasks or portfolio health.</p>
      )
    return (
      <>
        <p>
          {list.length} matching {list.length === 1 ? 'project' : 'projects'}
          {!matched.length && budget
            ? ' with spending over budget or at least 10 points ahead of progress'
            : ''}
          .
        </p>
        {list.map(({ p, s }) => (
          <div className="report-item" key={p.id}>
            <button className="link" onClick={() => go('Project', p)}>
              {p.name}
            </button>
            <p>
              {s.status} · Health {s.score}/100 · {p.progress}% complete · {cash(p.spent)} of{' '}
              {cash(p.budget)} spent
            </p>
            {due ? (
              p.items
                .filter((t) => !t.done && t.due <= shift(today, 7))
                .map((t) => (
                  <p key={t.id}>
                    {t.title} · {t.owner} · {fmt(t.due)}
                  </p>
                ))
            ) : (
              <p>
                {s.reason}. {s.actions[0]}
              </p>
            )}
          </div>
        ))}
      </>
    )
  }
  function send(s: string) {
    if (s.trim()) ask([s.trim(), ...questions].slice(0, 10))
    setQ('')
  }
  return (
    <>
      <Heading title="Assistant" sub="Ask about your portfolio using project names or keywords." />
      <section className="panel block stack">
        <h2 className="row">
          <Sparkles className="blue" size={21} />
          Project assistant
        </h2>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            send(q)
          }}
        >
          <input
            aria-label="Portfolio question"
            value={q}
            maxLength={200}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ask about delays, costs, risk or tasks…"
          />
          <button className="btn primary" disabled={!q.trim()}>
            <Send size={17} />
            Ask
          </button>
        </form>
        <div className="suggestions">
          {suggestions.map((s) => (
            <button className="btn" key={s} onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>
        <small>
          Uses keyword matching and the project's scoring rules. No external AI service is connected.
        </small>
      </section>
      {questions.map((s, i) => (
        <section className="panel block stack" key={i}>
          <h2>{s}</h2>
          {answer(s)}
        </section>
      ))}
    </>
  )
}
