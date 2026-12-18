import {
  Building2,
  ChevronRight,
  Construction,
  Download,
  Droplets,
  Landmark,
  Monitor,
  Plane,
  Plus,
  Route,
  Search,
  Sun,
  TrainFront,
  TramFront,
  X,
} from 'lucide-react'
import { createContext, useContext } from 'react'
import { cash, fmt, sectors, states, stats } from './model'
import type { Data, Doc, Item, Project, Status } from './schema'
export type Modal = {
  kind:
    | 'new'
    | 'edit'
    | 'add'
    | 'doc'
    | 'read'
    | 'explain'
    | 'remove'
    | 'export'
    | 'settings'
    | 'clear'
    | 'deleteDoc'
    | 'deleteItem'
  p?: Project
  item?: Item
  d?: Doc
  title?: string
  taskType?: Item['kind']
}
export type View =
  | 'Dashboard'
  | 'Projects'
  | 'Tasks'
  | 'Documents'
  | 'Risk analysis'
  | 'Alerts'
  | 'What-if simulator'
  | 'Reports'
  | 'Assistant'
  | 'Project'
export type Filter = Status | 'All projects'
export type Props = {
  guest: boolean
  accountAction?: () => void
  download: (id: string, name: string) => Promise<void>
  data: Data
  today: string
  view: View
  can: boolean
  busy: boolean
  modal: Modal | null
  open: (m: Modal | null) => void
  go: (s: View, p?: Project, filter?: Filter) => void
  save: (v: Partial<Data>, msg: string) => Promise<boolean>
  update: (p: Project, msg: string, attachment?: { id: string; file: File }) => Promise<boolean>
  notify: (s: string) => void
}
export const Context = createContext<Props>(null!)
export const useApp = () => useContext(Context)
export function ProjectIcon({ p }: { p: Project }) {
  const i = sectors.indexOf(p.sector)
  const Icon =
    [Route, TramFront, Landmark, Droplets, TrainFront, Sun, Building2, Plane, Monitor, Construction][
      i
    ] || Building2
  const kind = p.id === 'sample2' ? 3 : p.id === 'sample3' ? 1 : [0, 4, 3, 1, 5, 2, 4, 0, 5, 3][i] || 0
  return (
    <span className={'square project-icon kind' + kind}>
      <Icon size={21} />
    </span>
  )
}
export function ProjectName({ p }: { p: Project }) {
  return (
    <span className="project-name">
      <ProjectIcon p={p} />
      <span className="col">
        <b>{p.name}</b>
        <small>{p.location}</small>
      </span>
    </span>
  )
}
export function Badge({ s }: { s: Status }) {
  return (
    <span className={'badge kind' + (states.indexOf(s) + 1)}>
      <i />
      {s}
    </span>
  )
}
export function Progress({ value }: { value: number }) {
  return (
    <div className="progress">
      <div>
        <div style={{ width: value + '%' }} />
      </div>
      <span>{value}%</span>
    </div>
  )
}
export function Score({ v }: { v: number }) {
  return (
    <span className={'score kind' + (v >= 80 ? 1 : v >= 50 ? 2 : 3)}>
      <strong>{v}</strong> / 100
    </span>
  )
}
export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty">{children}</div>
}
export function SearchField({
  value,
  set,
  what,
}: {
  value: string
  set: (s: string) => void
  what: string
}) {
  return (
    <label className="search-field">
      <Search size={17} />
      <input
        value={value}
        aria-label={'Search ' + what}
        onChange={(e) => set(e.target.value)}
        placeholder={'Search ' + what + '…'}
      />
      {value && (
        <button className="icon-btn small" aria-label="Clear search" onClick={() => set('')}>
          <X size={15} />
        </button>
      )}
    </label>
  )
}
export function Heading({
  title,
  children,
  sub,
}: {
  title: string
  children?: React.ReactNode
  sub?: string
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  )
}
export function MainButtons() {
  const { open, can } = useApp()
  return (
    <>
      <button className="btn" onClick={() => open({ kind: 'export' })}>
        <Download size={17} />
        Export report
      </button>
      {can && (
        <button className="btn primary" onClick={() => open({ kind: 'new' })}>
          <Plus size={19} />
          New project
        </button>
      )}
    </>
  )
}
export function ProjectTable({ list }: { list: Project[] }) {
  const { go, today } = useApp()
  return !list.length ? (
    <Empty>No matching projects.</Empty>
  ) : (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Project name</th>
            <th>Status</th>
            <th>Progress</th>
            <th>Budget</th>
            <th>Health score</th>
            <th>Due date</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.map((p) => {
            const m = stats(p, today)
            return (
              <tr key={p.id} className="click-row" onClick={() => go('Project', p)}>
                <td>
                  <button className="text-left" aria-label={'Open ' + p.name}>
                    <ProjectName p={p} />
                  </button>
                </td>
                <td>
                  <Badge s={m.status} />
                </td>
                <td>
                  <Progress value={p.progress} />
                </td>
                <td>{cash(p.budget)}</td>
                <td>
                  <Score v={m.score} />
                </td>
                <td>{fmt(p.due)}</td>
                <td>
                  <ChevronRight size={17} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
