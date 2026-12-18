import {
  Activity,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ClipboardList,
  FileChartColumn,
  Files,
  FileText,
  Filter,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  Menu,
  PanelLeftClose,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import Charts, { Select } from './charts'
import {
  Context,
  Empty,
  Heading,
  MainButtons,
  ProjectIcon,
  ProjectTable,
  SearchField,
  useApp,
  type Modal,
  type Filter as StatusFilter,
  type View,
} from './context'
import Dialog from './dialog'
import { Documents } from './documents'
import { Alerts, Assistant, Reports, Risks, Simulator } from './intelligence'
import type { StorageAdapter } from './main'
import { alertId, fmt, saveHistory, states, stats } from './model'
import type { Data, Project, Store } from './schema'
import { ProjectPage, WorkList } from './work'

const menu = [
  [
    ['Dashboard', LayoutDashboard],
    ['Projects', FolderKanban],
    ['Tasks', ListChecks],
    ['Documents', Files],
    ['Alerts', Bell],
  ],
  [
    ['Risk analysis', ChartNoAxesCombined],
    ['What-if simulator', SlidersHorizontal],
    ['Reports', FileChartColumn],
    ['Assistant', Sparkles],
  ],
] as const
function Projects({ initial }: { initial: StatusFilter }) {
  const { data, today } = useApp()
  const [filter, setFilter] = useState<string>(initial)
  const [q, setQ] = useState(''),
    [order, setOrder] = useState('Default order')
  const list = data.projects.filter(
    (p) =>
      (filter === 'All projects' || stats(p, today).status === filter) &&
      [p.name, p.location, p.sector, p.manager].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  if (order === 'Lowest health') list.sort((a, b) => stats(a, today).score - stats(b, today).score)
  if (order === 'Due date') list.sort((a, b) => a.due.localeCompare(b.due))
  if (order === 'Highest budget') list.sort((a, b) => b.budget - a.budget)
  return (
    <>
      <Heading title="Projects">
        <MainButtons />
      </Heading>
      <section className="panel">
        <div className="toolbar">
          <SearchField value={q} set={setQ} what="projects" />
          <span className="muted">{list.length} results</span>
          <Select
            label="Filter status"
            icon={Filter}
            value={filter}
            onChange={setFilter}
            options={['All projects', ...states]}
          />
          <Select
            label="Sort projects"
            value={order}
            onChange={setOrder}
            options={['Default order', 'Due date', 'Lowest health', 'Highest budget']}
          />
        </div>
        <ProjectTable list={list} />
      </section>
    </>
  )
}
function Dashboard() {
  const { data, today, go, open } = useApp()
  const [status, setStatus] = useState('All statuses')
  const filtered = data.projects.filter(
    (p) => status === 'All statuses' || stats(p, today).status === status,
  )
  return (
    <>
      <Heading title="Dashboard">
        <MainButtons />
      </Heading>
      <Charts
        today={today}
        projects={data.projects}
        go={(s) => go('Projects', undefined, s)}
        method={() => open({ kind: 'explain' })}
      />
      <section className="panel">
        <div className="section-heading padded">
          <h2>Project overview</h2>
          <div className="actions">
            <Select
              label="Project status"
              value={status}
              options={['All statuses', ...states]}
              onChange={setStatus}
              icon={Filter}
            />
            <button
              className="link"
              onClick={() =>
                go(
                  'Projects',
                  undefined,
                  status === 'All statuses' ? 'All projects' : (status as StatusFilter),
                )
              }
            >
              View all
            </button>
          </div>
        </div>
        <ProjectTable list={filtered.slice(0, 5)} />
      </section>
      <Alerts compact />
    </>
  )
}
function Header({ toggle, unread }: { toggle: () => void; unread: number }) {
  const { data, go, today, open, guest, accountAction } = useApp()
  const [show, setShow] = useState(''),
    [q, setQ] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        input.current?.focus()
        setShow('search')
      }
      if (e.key === 'Escape') {
        setShow('')
        input.current?.blur()
      }
    }
    function outside(e: PointerEvent) {
      if (!(e.target as HTMLElement).closest('.dropdown')) setShow('')
    }
    window.addEventListener('keydown', keys)
    window.addEventListener('pointerdown', outside)
    return () => {
      window.removeEventListener('keydown', keys)
      window.removeEventListener('pointerdown', outside)
    }
  }, [])
  const match = (s: string) => s.toLowerCase().includes(q.toLowerCase().trim())
  const results = data.projects
    .flatMap((p) => [
      ...(match([p.name, p.location, p.manager, p.sector].join(' '))
        ? [{ label: p.name, sub: p.location, icon: <ProjectIcon p={p} />, fn: () => go('Project', p) }]
        : []),
      ...(!q.trim()
        ? []
        : p.items
            .filter((t) => match(t.title))
            .map((t) => ({
              label: t.title,
              sub: t.kind + ' · ' + p.name,
              icon: <ClipboardList size={19} />,
              fn: () => go('Project', p),
            }))),
      ...(!q.trim()
        ? []
        : p.docs
            .filter((d) => match(d.name + ' ' + d.body))
            .map((d) => ({
              label: d.name,
              sub: p.name,
              icon: <FileText size={19} />,
              fn: () => open({ kind: 'read', p, d }),
            }))),
    ])
    .slice(0, 8)
  function pick(fn: () => void) {
    input.current?.blur()
    setShow('')
    setQ('')
    fn()
  }
  return (
    <header className="topbar">
      <button className="mobile-menu icon-btn" aria-label="Open menu" onClick={toggle}>
        <Menu size={23} />
      </button>
      <div className="dropdown global-search">
        <Search size={20} />
        <input
          ref={input}
          placeholder="Search projects, tasks, documents..."
          aria-label="Search workspace"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setShow('search')
          }}
          onFocus={() => setShow('search')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results.length) pick(results[0].fn)
          }}
        />
        {q ? (
          <button
            onClick={() => {
              setQ('')
              input.current?.focus()
            }}
            aria-label="Clear"
            className="icon-btn small"
          >
            <X size={16} />
          </button>
        ) : (
          <kbd>Ctrl K</kbd>
        )}
        {show === 'search' && (
          <div className="popup search-pop">
            <div className="eyebrow">{q ? 'Search results' : 'Projects'}</div>
            {results.map((r, i) => (
              <button key={i} onClick={() => pick(r.fn)}>
                {r.icon}
                <span className="col">
                  <b>{r.label}</b>
                  <small>{r.sub}</small>
                </span>
              </button>
            ))}
            {!results.length && <Empty>No matches found</Empty>}
          </div>
        )}
      </div>
      <div className="top-right">
        <span className="date">
          <CalendarDays size={17} />
          {fmt(today)}
        </span>
        <button
          className="icon-btn notify"
          aria-label={'Alerts, ' + unread + ' unread'}
          onClick={() => go('Alerts')}
        >
          <Bell size={21} />
          {unread > 0 && <i />}
        </button>
        <div className="dropdown account">
          <button
            onClick={() => setShow(show === 'user' ? '' : 'user')}
            className="profile"
            aria-label="Profile menu"
          >
            {data.name === 'Rohan Sharma' ? (
              <span className="avatar portrait" />
            ) : (
              <span className="avatar">
                {data.name
                  .split(' ')
                  .map((s) => s[0])
                  .slice(0, 2)
                  .join('')}
              </span>
            )}
            <span className="col">
              <b>{data.name}</b>
              <small>{guest ? 'Guest · This browser' : data.role}</small>
            </span>
            <ChevronDown size={16} />
          </button>
          {show === 'user' && (
            <div className="popup profile-pop">
              <span className="eyebrow">{data.team}</span>
              <button onClick={() => pick(() => open({ kind: 'settings' }))}>
                <Settings size={18} />
                Profile & settings
              </button>
              <button onClick={() => pick(() => open({ kind: 'explain' }))}>
                <Activity size={18} />
                Scoring guide
              </button>
              {guest && (
                <small>
                  Guest changes stay in this browser.
                  {accountAction ? ' Signing in opens a separate personal workspace.' : ''}
                </small>
              )}
              {accountAction && (
                <button className="link" onClick={() => pick(accountAction)}>
                  {guest ? 'Sign in with email' : 'Sign out'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
export default function Workspace({
  initial,
  guest,
  storage,
  accountAction,
}: {
  initial: Store
  guest: boolean
  storage: StorageAdapter
  accountAction?: () => void
}) {
  const [store, setStore] = useState(initial),
    [mobile, setMobile] = useState(false)
  const { data, today } = store
  const [page, setPage] = useState<{ view: View; id?: string; filter: StatusFilter }>({
    view: 'Dashboard',
    filter: 'All projects',
  })
  const { view } = page
  const [modal, open] = useState<Modal | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [toast, notify] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const selected = data.projects.find((p) => p.id === page.id)
  const can = data.role !== 'Stakeholder'
  const unread = data.projects.filter(
    (p) => stats(p, today).status !== 'On track' && !data.read.includes(alertId(p, today)),
  ).length
  const saving = useRef(false)
  function go(view: View, p?: Project, filter: StatusFilter = 'All projects') {
    setPage({ view, id: p?.id, filter })
    setMobile(false)
    open(null)
    setError('')
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => notify(''), 3200)
    return () => clearTimeout(t)
  }, [toast])
  useEffect(() => {
    if (modal || busy) return
    let cancelled = false
    async function refresh() {
      if (document.hidden) return
      try {
        const latest = await storage.read()
        if (!cancelled && !saving.current)
          setStore((v) =>
            latest.version >= v.version && (latest.version !== v.version || latest.today !== v.today)
              ? latest
              : v,
          )
      } catch {}
    }

    const timer = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => {
      cancelled = true
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [modal, busy, storage])
  async function save(changes: Partial<Data>, msg: string, attachment?: { id: string; file: File }) {
    if (saving.current) return false
    saving.current = true
    setBusy(true)
    setError('')
    try {
      const next = { ...data, ...changes }
      const result = await storage.save(store, next, attachment)
      setStore(result)
      open(null)
      notify(msg)
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save changes. Check your connection.')
      return false
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  function update(p: Project, msg: string, attachment?: { id: string; file: File }) {
    const record = saveHistory(p, today)
    return save(
      {
        projects: data.projects.some((x) => x.id === p.id)
          ? data.projects.map((x) => (x.id === p.id ? record : x))
          : [record, ...data.projects],
      },
      msg,
      attachment,
    )
  }
  return (
    <Context.Provider
      value={{
        guest,
        accountAction,
        download: storage.download,
        data,
        view,
        go,
        can,
        open: (m) => {
          open(m)
          setError('')
        },
        today,
        modal,
        busy,
        save,
        update,
        notify,
      }}
    >
      <div className={'shell ' + (mobile ? 'mobile-open ' : '') + (collapsed ? 'collapsed' : '')}>
        {mobile && <button className="shade" aria-label="Close menu" onClick={() => setMobile(false)} />}
        <aside className="sidebar">
          <div className="brand">
            <button onClick={() => go('Dashboard')} aria-label="ProPulse home">
              <img src="/favicon.svg" width="35" height="35" alt="" />
              <span>ProPulse</span>
            </button>
            <button
              className="collapse"
              title={collapsed ? 'Expand menu' : 'Collapse menu'}
              onClick={() => setCollapsed(!collapsed)}
            >
              <PanelLeftClose size={17} />
            </button>
            <button className="mobile-menu" aria-label="Close menu" onClick={() => setMobile(false)}>
              <X size={22} />
            </button>
          </div>
          <nav>
            {menu.map((g, i) => (
              <div key={i} className="nav-group">
                <div className="eyebrow">{i ? 'Intelligence' : 'Workspace'}</div>
                {g.map(([label, Icon]) => (
                  <button
                    key={label}
                    title={label}
                    aria-current={
                      view === label || (label === 'Projects' && view === 'Project') ? 'page' : undefined
                    }
                    onClick={() => go(label)}
                  >
                    <Icon size={20} />
                    <span>{label}</span>
                    {label === 'Alerts' && unread > 0 && <em>{unread}</em>}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <div className="skyline" aria-hidden />
          <div className="side-end">
            <button
              title="Settings"
              onClick={() => {
                setMobile(false)
                open({ kind: 'settings' })
              }}
            >
              <Settings size={20} />
              <span>Settings</span>
            </button>
          </div>
        </aside>
        <div className="content">
          <Header unread={unread} toggle={() => setMobile(true)} />
          <main>
            {error && !modal && <div className="error">{error}</div>}
            {!can && (
              <div className="notice">
                Read-only stakeholder preview{' '}
                <button className="link" onClick={() => open({ kind: 'settings' })}>
                  Switch view
                </button>
              </div>
            )}
            {view === 'Dashboard' ? (
              <Dashboard />
            ) : view === 'Projects' ? (
              <Projects key={page.filter} initial={page.filter} />
            ) : view === 'Project' ? (
              selected ? (
                <ProjectPage p={selected} />
              ) : (
                <Projects initial="All projects" />
              )
            ) : view === 'Tasks' ? (
              <WorkList />
            ) : view === 'Documents' ? (
              <Documents />
            ) : view === 'Risk analysis' ? (
              <Risks />
            ) : view === 'Alerts' ? (
              <Alerts />
            ) : view === 'Reports' ? (
              <Reports />
            ) : view === 'What-if simulator' ? (
              <Simulator key={page.id} initial={selected} />
            ) : (
              <Assistant />
            )}
            <footer>
              <span>
                ProPulse · {data.team}
                {guest ? ' · Guest changes stay in this browser' : ''}
              </span>
              {data.projects.some((p) => p.sample) && (
                <button onClick={() => open({ kind: 'settings' })}>Includes sample projects</button>
              )}
            </footer>
          </main>
        </div>
        {modal && <Dialog key={modal.kind} error={error} />}
        {toast && (
          <div className="toast" role="status">
            <Check size={17} />
            {toast}
          </div>
        )}
      </div>
    </Context.Provider>
  )
}
