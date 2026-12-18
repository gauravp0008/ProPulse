import {
  CalendarDays,
  Check,
  ChevronRight,
  CircleAlert,
  Flag,
  Info,
  ListChecks,
  MapPin,
  Pencil,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useState } from 'react'
import { Select } from './charts'
import { Badge, Empty, Heading, Score, SearchField, useApp } from './context'
import { Documents } from './documents'
import { cash, fmt, stats } from './model'
import type { Item, Project } from './schema'
export function WorkList({ p }: { p?: Project }) {
  const { data, can, go, open, update, today, busy } = useApp()
  const [q, setQ] = useState(''),
    [status, setStatus] = useState('All statuses'),
    [kind, setKind] = useState('All types')
  const list = (p ? [p] : data.projects)
    .flatMap((p) => p.items.map((t) => ({ p, t })))
    .filter(
      ({ p, t }) =>
        (kind === 'All types' || kind === t.kind) &&
        (status === 'All statuses' ||
          (status === 'Completed' ? t.done : !t.done && (status === 'Open' || t.due < today))) &&
        [p.name, t.owner, t.title].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => Number(a.t.done) - Number(b.t.done) || a.t.due.localeCompare(b.t.due))
  function toggle(p: Project, t: Item) {
    update(
      {
        ...p,
        items: p.items.map((x) =>
          x.id === t.id ? { ...t, done: !t.done, closed: t.done ? undefined : today } : x,
        ),
      },
      t.done ? 'Reopened' : t.kind === 'Risk' ? 'Risk resolved' : 'Marked complete',
    )
  }
  const action = can && (
    <button
      className="btn primary"
      onClick={() => open({ kind: data.projects.length ? 'add' : 'new', p })}
    >
      <Plus size={18} />
      {data.projects.length ? 'Add item' : 'New project'}
    </button>
  )
  return (
    <>
      {!p && (
        <Heading title="Tasks" sub="Track tasks, milestones and risks across projects.">
          {action}
        </Heading>
      )}
      <section className="panel">
        {p && (
          <div className="section-heading padded">
            <h2>Tasks, milestones & risks</h2>
            {action}
          </div>
        )}
        <div className="toolbar">
          {!p && <SearchField value={q} set={setQ} what="items or owners" />}
          <Select
            value={kind}
            onChange={setKind}
            options={['All types', 'Task', 'Milestone', 'Risk']}
            label="Item type"
          />
          <Select
            value={status}
            onChange={setStatus}
            options={['All statuses', 'Open', 'Overdue', 'Completed']}
            label="Completion status"
          />
        </div>
        {list.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Work item</th>
                  <th>Type</th>
                  {!p && <th>Project</th>}
                  <th>Owner</th>
                  <th>Due date</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map(({ p: pr, t }) => {
                  const Icon =
                    t.kind === 'Milestone' ? Flag : t.kind === 'Risk' ? CircleAlert : ListChecks
                  return (
                    <tr key={t.id}>
                      <td>
                        <div className="row">
                          <button
                            className={'check ' + (t.done ? 'done' : '')}
                            aria-pressed={t.done}
                            title={t.done ? 'Reopen' : 'Complete'}
                            aria-label={(t.done ? 'Reopen ' : 'Complete ') + t.title}
                            disabled={!can || busy}
                            onClick={() => toggle(pr, t)}
                          >
                            {t.done && <Check size={15} />}
                          </button>
                          <b className={'wrap ' + (t.done ? 'strike' : '')}>{t.title}</b>
                        </div>
                      </td>
                      <td>
                        <span className="row muted">
                          <Icon size={16} />
                          {t.kind}
                        </span>
                      </td>
                      {!p && (
                        <td>
                          <button className="link text-left wrap" onClick={() => go('Project', pr)}>
                            {pr.name}
                          </button>
                        </td>
                      )}
                      <td>{t.owner}</td>
                      <td className={!t.done && t.due < today ? 'danger' : ''}>{fmt(t.due)}</td>
                      <td>
                        {can && (
                          <div className="row">
                            <button
                              className="icon-btn small"
                              title="Edit item"
                              onClick={() => open({ kind: 'add', p: pr, item: t })}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              className="icon-btn small"
                              title="Delete item"
                              onClick={() => open({ kind: 'deleteItem', p: pr, item: t })}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No matching work items.</Empty>
        )}
      </section>
    </>
  )
}
export function Recommendations({ p }: { p: Project }) {
  const { today, can, open } = useApp()
  const s = stats(p, today)
  return (
    <section className="panel block">
      <h2 className="row">
        <Sparkles size={19} className="blue" />
        Recommended actions
      </h2>
      {s.actions.map((title) => (
        <div key={title} className="recommendation">
          <span>{title}</span>
          {can &&
            (p.items.some((x) => x.title === title) ? (
              <small>Task added</small>
            ) : (
              <button className="link" onClick={() => open({ kind: 'add', p, title })}>
                Create task
              </button>
            ))}
        </div>
      ))}
    </section>
  )
}
export function ProjectPage({ p }: { p: Project }) {
  const { go, today, can, open } = useApp(),
    s = stats(p, today)
  return (
    <>
      <div className="breadcrumb">
        <button onClick={() => go('Projects')}>Projects</button>
        <ChevronRight size={15} />
        {p.sector}
        {p.sample && <span>· Sample project</span>}
      </div>
      <Heading title={p.name}>
        <button className="btn" onClick={() => go('What-if simulator', p)}>
          <SlidersHorizontal size={16} />
          Simulate
        </button>
        {can && (
          <>
            <button className="btn primary" onClick={() => open({ kind: 'edit', p })}>
              <Pencil size={16} />
              Edit project
            </button>
            <button
              className="icon-btn"
              onClick={() => open({ kind: 'remove', p })}
              title="Delete project"
            >
              <Trash2 size={18} />
            </button>
          </>
        )}
      </Heading>
      <div className="project-meta">
        <Badge s={s.status} />
        <a
          target="_blank"
          rel="noreferrer"
          href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.location)}
        >
          <MapPin size={16} />
          {p.location}
        </a>
        <span>
          <UserRound size={16} />
          {p.manager}
        </span>
        <span>
          <CalendarDays size={16} />
          {fmt(p.start)} – {fmt(p.due)}
        </span>
      </div>
      <div className="tiles">
        <div className="panel block">
          <span>
            Health score{' '}
            <button
              className="inline-icon"
              title="Scoring guide"
              onClick={() => open({ kind: 'explain' })}
            >
              <Info size={16} />
            </button>
          </span>
          <h2>
            <Score v={s.score} />
          </h2>
          <small>{s.reason}</small>
        </div>
        <div className="panel block">
          <span>Progress</span>
          <h2>{p.progress}%</h2>
          <small>Planned {p.plan}%</small>
        </div>
        <div className="panel block">
          <span>Spent</span>
          <h2>{cash(p.spent)}</h2>
          <small>
            {Math.round(s.used)}% of {cash(p.budget)}
          </small>
        </div>
        <div className="panel block">
          <span>Estimated finish</span>
          <h2>{fmt(s.forecastDate)}</h2>
          <small>{s.projectedDelay ? s.projectedDelay + ' days past target' : 'Within target'}</small>
        </div>
      </div>
      <section className="panel block stack">
        <div className="section-heading">
          <h2>Forecast</h2>
          <button className="link" onClick={() => open({ kind: 'explain' })}>
            How it works
          </button>
        </div>
        <p>
          {s.history
            ? s.history.finish
              ? 'At the recent rate of ' +
                (s.history.rate * 7).toFixed(1) +
                ' percentage points per week, progress could reach 100% by ' +
                fmt(s.history.finish) +
                '.'
              : 'Recent progress is too slow to estimate a finish from history.'
            : 'A pace forecast needs at least three readings spanning two weeks.'}{' '}
          {s.forecastCost !== null
            ? 'At the current spending rate, the estimated final cost is ' + cash(s.forecastCost) + '.'
            : 'A cost forecast will appear after the first progress update.'}
        </p>
      </section>
      {p.note && <div className="notice wrap">Project notes · {p.note}</div>}
      <Recommendations p={p} />
      <WorkList p={p} />
      <Documents p={p} />
    </>
  )
}
