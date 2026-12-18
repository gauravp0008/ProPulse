import { ChevronRight, FileChartColumn, FileDown, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp } from './context'
import { ReadDoc, UploadForm } from './documents'
import { downloadCsv } from './intelligence'
import { blank, sectors, shift, uid } from './model'
import type { Data, Item, Project } from './schema'
function Finish({ label, red = false }: { label: string; red?: boolean }) {
  const { busy, open } = useApp()
  return (
    <div className="form-actions">
      <button type="button" className="btn" disabled={busy} onClick={() => open(null)}>
        Cancel
      </button>
      <button className={'btn ' + (red ? 'destructive' : 'primary')} disabled={busy}>
        {busy ? 'Saving…' : label}
      </button>
    </div>
  )
}
function ProjectForm() {
  const { today, data, modal, update, go } = useApp()
  const existing = modal!.p,
    p = existing || blank(today)
  const [start, setStart] = useState(p.start)
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget),
      val = (key: string) => String(form.get(key) || '').trim()
    const next: Project = {
      ...p,
      id: existing ? p.id : uid(),
      name: val('name'),
      manager: val('manager'),
      sector: val('sector'),
      location: val('location'),
      start,
      due: val('due'),
      progress: +val('progress'),
      plan: +val('plan'),
      spent: +val('spent'),
      budget: +val('budget'),
      delay: +val('delay'),
      note: val('note'),
    }
    if (await update(next, existing ? 'Project updated' : 'Project created')) go('Project', next)
  }
  return (
    <form className="stack" onSubmit={submit}>
      <label>
        Project name
        <input
          required
          maxLength={120}
          name="name"
          pattern=".*\S.*"
          placeholder="e.g. Pune Metro Extension"
          defaultValue={p.name}
        />
      </label>
      <div className="form-grid">
        <label>
          Location
          <input
            required
            name="location"
            pattern=".*\S.*"
            maxLength={100}
            placeholder="City, state"
            defaultValue={p.location}
          />
        </label>
        <label>
          Sector
          <select name="sector" defaultValue={p.sector}>
            {sectors.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label className="full">
          Project manager
          <input
            name="manager"
            maxLength={80}
            required
            pattern=".*\S.*"
            defaultValue={p.manager || data.name}
          />
        </label>
        <label>
          Start date
          <input
            type="date"
            required
            name="start"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            max="9998-12-31"
          />
        </label>
        <label>
          Due date
          <input type="date" required name="due" min={start} defaultValue={p.due} max="9998-12-31" />
        </label>
        <label>
          Budget (₹ Cr)
          <input
            name="budget"
            type="number"
            required
            min="0.0000001"
            step="any"
            max="10000000000"
            defaultValue={p.budget || ''}
            placeholder="0.00"
          />
        </label>
        <label>
          Spent (₹ Cr)
          <input
            name="spent"
            type="number"
            min="0"
            step="any"
            max="10000000000"
            required
            defaultValue={p.spent}
          />
        </label>
        <label>
          Actual progress (%)
          <input name="progress" type="number" min={0} max={100} required defaultValue={p.progress} />
        </label>
        <label>
          Planned progress (%)
          <input name="plan" type="number" min={0} max={100} required defaultValue={p.plan} />
        </label>
        <label>
          Reported delay (days)
          <input name="delay" type="number" min="0" max="3650" required defaultValue={p.delay} />
        </label>
        <label>
          Notes (optional)
          <input name="note" maxLength={600} placeholder="Issue or update" defaultValue={p.note} />
        </label>
      </div>
      <Finish label={existing ? 'Save changes' : 'Create project'} />
    </form>
  )
}
function ItemForm() {
  const { data, modal, update, today } = useApp()
  const { p, item, title, taskType } = modal!
  const [kind, setKind] = useState<Item['kind']>(item?.kind || taskType || 'Task')
  const [id, setId] = useState(p?.id || data.projects[0].id)
  const project = data.projects.find((x) => x.id === id)!
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        const next: Item = {
          ...item,
          id: item?.id || uid(),
          title: String(form.get('title')).trim(),
          kind,
          owner: String(form.get('owner')).trim(),
          due: String(form.get('due')),
          done: item?.done || false,
        }
        update(
          {
            ...project,
            items: item
              ? project.items.map((t) => (item.id === t.id ? next : t))
              : [...project.items, next],
          },
          kind + (item ? ' updated' : ' added'),
        )
      }}
    >
      <label>
        Project
        <select disabled={!!item} value={id} onChange={(e) => setId(e.target.value)}>
          {data.projects.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Type
        <select value={kind} onChange={(e) => setKind(e.target.value as Item['kind'])}>
          {['Task', 'Milestone', 'Risk'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label>
        {kind} title
        <input
          name="title"
          required
          pattern=".*\S.*"
          maxLength={200}
          placeholder="Describe the work or risk"
          defaultValue={item?.title || title}
        />
      </label>
      <div className="form-grid">
        <label>
          Owner
          <input
            key={id}
            required
            name="owner"
            pattern=".*\S.*"
            maxLength={80}
            defaultValue={item?.owner || project.manager}
          />
        </label>
        <label>
          Due date
          <input
            name="due"
            type="date"
            required
            defaultValue={item?.due || shift(today, 7)}
            max="9998-12-31"
          />
        </label>
      </div>
      <Finish label={item ? 'Save changes' : 'Add ' + kind.toLowerCase()} />
    </form>
  )
}
function Settings() {
  const { data, open, save, guest } = useApp()
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        save(
          {
            name: String(form.get('name')).trim(),
            team: String(form.get('team')).trim(),
            role: form.get('role') as Data['role'],
          },
          'Settings saved',
        )
      }}
    >
      <label>
        Display name
        <input name="name" pattern=".*\S.*" required defaultValue={data.name} maxLength={40} />
      </label>
      <label>
        Workspace name
        <input name="team" pattern=".*\S.*" required defaultValue={data.team} maxLength={40} />
      </label>
      <label>
        Role preview
        <select name="role" defaultValue={data.role}>
          <option>Project Manager</option>
          <option>Administrator</option>
          <option>Stakeholder</option>
        </select>
      </label>
      <small>
        {guest
          ? 'Guest projects and files are stored in this browser. Anyone using this browser profile can see them.'
          : 'Your signed-in projects and documents are private to your account.'}{' '}
        These views demonstrate editing and read-only workflows. Administrators can clear sample
        projects.
      </small>
      {data.projects.some((p) => p.sample) && (
        <div className="notice">
          <span>{data.projects.filter((p) => p.sample).length} sample projects · Team Yukti demo</span>
          {data.role === 'Administrator' && (
            <button className="link danger" type="button" onClick={() => open({ kind: 'clear' })}>
              Clear samples
            </button>
          )}
        </div>
      )}
      <Finish label="Save settings" />
    </form>
  )
}
function Guide() {
  return (
    <div className="stack guide">
      <p>
        ProPulse starts each project at 100 and subtracts points for four signals. The score has a floor
        of zero and is based on the latest project update.
      </p>
      <ul>
        <li>
          <b>Schedule</b> loses 1.5 points per percentage point behind plan, up to 35.
        </li>
        <li>
          <b>Cost</b> loses 1.4 points per percentage point that budget use exceeds progress, up to 30.
        </li>
        <li>
          <b>Delay</b> costs 20 points plus one per day, capped at 35. The larger of reported and overdue
          days applies to unfinished projects.
        </li>
        <li>
          <b>Open risks</b> cost 10 each and overdue items cost 5 each, up to 25 together.
        </li>
      </ul>
      <p>
        <b>Delayed</b> means an active delay or missed deadline. <b>At risk</b> means a score below 80, a
        gap of at least 10 percentage points, an exceeded budget, an overdue item or an open risk. Other
        projects are <b>on track</b>.
      </p>
      <p>
        Projected cost divides spending by the fraction completed. The finish estimate uses the latest of
        the target plus reported delay, the target plus the progress gap times planned duration and the
        finish at recent pace. Pace fits a straight line to at least three readings spanning 14 to 100
        days. A flat or declining pace has no projected finish. Estimates use simple rules and do not
        predict contractor performance.
      </p>
      <p>
        Progress charts average the latest reported values for each month. Current totals include all
        saved projects.
      </p>
    </div>
  )
}
export default function Dialog({ error }: { error: string }) {
  const { modal, open, busy, data, update, save, go, today } = useApp()
  const { kind, p, d, item } = modal!
  const [lock, setLock] = useState(false)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      node.close()
      document.body.style.overflow = ''
    }
  }, [])
  const title = {
    new: 'New project',
    edit: 'Edit project',
    add: item ? 'Edit item' : 'Add work item',
    doc: 'Add document',
    read: d?.name,
    remove: 'Delete project?',
    explain: 'Project health & forecasts',
    export: 'Export report',
    settings: 'Workspace settings',
    clear: 'Clear sample projects?',
    deleteDoc: 'Delete document?',
    deleteItem: 'Delete item?',
  }[kind]
  function close() {
    if (!busy && !lock) open(null)
  }
  async function remove() {
    if (kind === 'deleteDoc')
      return update({ ...p!, docs: p!.docs.filter((x) => x.id !== d!.id) }, 'Document removed')
    if (kind === 'deleteItem')
      return update({ ...p!, items: p!.items.filter((x) => x.id !== item!.id) }, 'Item removed')
    if (
      await save(
        { projects: data.projects.filter((x) => (kind === 'clear' ? !x.sample : x.id !== p!.id)) },
        kind === 'clear' ? 'Samples removed' : 'Project deleted',
      )
    )
      go('Projects')
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-content">
        <div className="section-heading">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {kind === 'new' || kind === 'edit' ? (
          <ProjectForm />
        ) : kind === 'add' ? (
          <ItemForm />
        ) : kind === 'settings' ? (
          <Settings />
        ) : kind === 'explain' ? (
          <Guide />
        ) : kind === 'doc' ? (
          <UploadForm lock={setLock} />
        ) : kind === 'read' ? (
          <ReadDoc p={p!} d={d!} />
        ) : kind === 'export' ? (
          <div className="stack">
            <p className="muted">Choose a format for all {data.projects.length} projects.</p>
            <button className="export-choice" onClick={() => go('Reports')}>
              <FileChartColumn />
              <span className="col">
                <b>Weekly report · PDF</b>
                <small>Preview the report, filter by project and print or save as PDF.</small>
              </span>
              <ChevronRight size={17} />
            </button>
            <button
              className="export-choice"
              onClick={() => {
                downloadCsv(data.projects, today)
                open(null)
              }}
            >
              <FileDown />
              <span className="col">
                <b>Project data · CSV</b>
                <small>Download budgets, progress, forecasts and recommendations.</small>
              </span>
              <ChevronRight size={17} />
            </button>
          </div>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              remove()
            }}
          >
            <p>
              {kind === 'clear'
                ? 'This permanently removes all sample projects, including any edits and files added to them. Projects you created will stay.'
                : kind === 'remove'
                  ? 'This permanently removes ' + p!.name + ' and its work items and documents.'
                  : 'Permanently remove “' + (item?.title || d?.name) + '” from ' + p!.name + '?'}
            </p>
            <Finish red label={kind === 'clear' ? 'Clear samples' : 'Delete'} />
          </form>
        )}
      </div>
    </dialog>
  )
}
