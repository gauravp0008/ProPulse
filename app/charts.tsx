import {
  ChevronDown,
  CircleCheck,
  Clock3,
  Folders,
  Info,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { colors, fmt, states, trend } from './model'
import type { Project, Status } from './schema'

export function Select({
  value,
  onChange,
  options,
  label,
  icon: Icon,
  extra = '',
}: {
  value: string
  onChange: (s: string) => void
  options: (string | [string, string])[]
  label: string
  icon?: LucideIcon
  extra?: string
}) {
  return (
    <label className={'select ' + extra}>
      {Icon && <Icon size={16} />}
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) =>
          Array.isArray(o) ? (
            <option key={o[0]} value={o[0]}>
              {o[1]}
            </option>
          ) : (
            <option key={o}>{o}</option>
          ),
        )}
      </select>
      <ChevronDown size={15} />
    </label>
  )
}
function pathFor(points: number[][]) {
  let d = ''
  points.forEach(([x, y], i) => {
    if (!i) {
      d = 'M' + x + ',' + y
      return
    }
    const [px, py] = points[i - 1],
      before = points[i - 2] || points[i - 1],
      after = points[i + 1] || points[i]
    const h = (x - px) / 3
    const a = (y - before[1]) / (x - before[0]),
      b = (after[1] - py) / (after[0] - px)
    d += ' C' + (px + h) + ',' + (py + h * a) + ' ' + (x - h) + ',' + (y - h * b) + ' ' + x + ',' + y
  })
  return d
}
function Spark({ values, color, id }: { values: number[]; color: string; id: number }) {
  const max = Math.max(...values),
    min = Math.min(...values)
  const d = pathFor(
    values.map((v, i) => [
      (i * 112) / (values.length - 1),
      max === min ? 23 : 34 - (28 * (v - min)) / (max - min),
    ]),
  )
  return (
    <svg aria-hidden className="spark" viewBox="-2 0 116 46" preserveAspectRatio="none">
      <defs>
        <linearGradient id={'s' + id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".23" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + 'L112 46 H0 Z'} fill={'url(#s' + id + ')'} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2.1"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
type Filter = 'All projects' | Status
export default function Charts({
  projects,
  today,
  go,
  method,
}: {
  projects: Project[]
  today: string
  go: (s: Filter) => void
  method: () => void
}) {
  const [months, setMonths] = useState('6'),
    [active, setActive] = useState(-1),
    [focus, setFocus] = useState(-1)
  const history = trend(projects, today, 12)
  const all = history[11].counts
  const n = Number(months)
  const values = history.slice(-n)
  const xy = (i: number, v: number) => [(i * 550) / (n - 1), 180 - 1.8 * v]
  const data = (key: 'progress' | 'plan') =>
    values
      .map((v, i) => ({ ...v, x: xy(i, v[key])[0], y: xy(i, v[key])[1] }))
      .filter((v) => v.count > 0)
      .map((v) => [v.x, v.y])
  const a = data('progress'),
    b = data('plan')
  const titles = ['Total projects', ...states]
  const icons = [Folders, CircleCheck, TriangleAlert, Clock3]
  const count = projects.length
  const shares = all.slice(1).map((v) => (count ? (100 * v) / count : 0))
  const percents = shares.map(Math.floor)
  const remainders = shares
    .map((v, i) => ({ i, value: v - percents[i] }))
    .sort((a, b) => b.value - a.value)
  if (count)
    for (const { i } of remainders.slice(0, 100 - percents.reduce((a, b) => a + b, 0))) percents[i]++
  const point = values[active]
  const offset = (i: number) =>
    (all.slice(1, i + 1).reduce((a, b) => a + b, 0) / Math.max(1, count)) * 100
  return (
    <>
      <div className="summary">
        {titles.map((name, i) => {
          const Icon = icons[i],
            color = ['#2764f7', ...colors][i]
          return (
            <button
              className={'panel metric kind' + i}
              key={name}
              onClick={() => go(i ? states[i - 1] : 'All projects')}
            >
              <div className="metric-title">
                <span className="square">
                  <Icon size={21} />
                </span>
                {name}
              </div>
              <div className="metric-bottom">
                <strong>{all[i]}</strong>
                <Spark id={i} color={color} values={history.map((t) => t.counts[i])} />
              </div>
            </button>
          )
        })}
      </div>
      <div className="chart-grid">
        <section className="panel chart">
          <div className="section-heading">
            <h2>Progress overview</h2>
            <Select
              label="Time range"
              options={['3', '6', '12'].map((s) => [s, 'Last ' + s + ' months'] as [string, string])}
              value={months}
              onChange={(s) => {
                setActive(-1)
                setMonths(s)
              }}
            />
          </div>
          <div className="legend">
            <span>
              <i />
              Actual progress
            </span>
            <span>
              <i />
              Planned progress
            </span>
          </div>
          <div className="plot" onMouseLeave={() => setActive(-1)}>
            {[100, 80, 60, 40, 20, 0].map((v, i) => (
              <div className="grid-rule" key={v} style={{ top: i * 20 + '%' }}>
                <span>{v}%</span>
              </div>
            ))}
            <svg viewBox="0 0 550 180" preserveAspectRatio="none" aria-hidden>
              <defs>
                <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#2467fc" stopOpacity=".22" />
                  <stop offset="1" stopColor="#347eff" stopOpacity=".01" />
                </linearGradient>
              </defs>
              {a.length > 0 && (
                <>
                  <path d={pathFor(a) + ' L550,180 L' + a[0][0] + ',180 Z'} fill="url(#area)" />
                  <path
                    d={pathFor(b)}
                    fill="none"
                    stroke="#98a6bf"
                    strokeWidth="2"
                    strokeDasharray="6 6"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={pathFor(a)}
                    fill="none"
                    stroke="#2666ff"
                    strokeWidth="3"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              )}
            </svg>
            {values.map((v, i) => (
              <button
                key={v.date}
                aria-label={
                  v.label +
                  (v.count ? ': ' + v.progress + '% actual, ' + v.plan + '% planned' : ': no records')
                }
                className={'plot-tick ' + (active === i ? 'focused' : '')}
                style={{ left: (i / (n - 1)) * 100 + '%', width: 100 / (n - 1) + '%' }}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(-1)}
                onClick={() => setActive(i)}
                onMouseEnter={() => setActive(i)}
              >
                {v.count > 0 && <i style={{ top: 100 - v.progress + '%' }} />}
                <span>{n === 12 ? v.label[0] : v.label}</span>
              </button>
            ))}
            {!a.length && <div className="empty-chart">No progress recorded</div>}
            {point && (
              <aside
                className="chart-tip"
                style={{ left: Math.min(76, Math.max(23, (active / (n - 1)) * 100)) + '%' }}
              >
                <b>{fmt(point.date)}</b>
                {point.count ? (
                  <>
                    <span>
                      Actual <b>{point.progress}%</b>
                    </span>
                    <span>
                      Planned <b>{point.plan}%</b>
                    </span>
                  </>
                ) : (
                  'No data'
                )}
              </aside>
            )}
          </div>
        </section>
        <section className="panel chart distribution">
          <div className="section-heading">
            <h2>Project status</h2>
            <button
              className="icon-btn small"
              title="How status is calculated"
              aria-label="How status is calculated"
              onClick={method}
            >
              <Info size={18} />
            </button>
          </div>
          <div className="donut-flex">
            <div className="donut" onMouseLeave={() => setFocus(-1)}>
              <svg viewBox="0 0 200 200" aria-label="Project status breakdown">
                {!count && (
                  <circle cx="100" cy="100" r="83" fill="none" stroke="#eef2f8" strokeWidth="26" />
                )}
                {states.map((s, i) => {
                  const share = (all[i + 1] * 100) / (count || 1),
                    g = share === 100 ? 0 : Math.min(0.55, share * 0.15)
                  return (
                    share > 0 && (
                      <circle
                        key={s}
                        transform="rotate(-90 100 100)"
                        fill="none"
                        pathLength="100"
                        cx="100"
                        cy="100"
                        r="83"
                        strokeWidth={focus === i ? 31 : 27}
                        stroke={colors[i]}
                        strokeDasharray={share - g + ' ' + (100 - share + g)}
                        strokeDashoffset={-offset(i) - g / 2}
                        onMouseEnter={() => setFocus(i)}
                        onClick={() => go(s)}
                      />
                    )
                  )
                })}
              </svg>
              <div className="donut-text">
                <strong>{all[focus + 1]}</strong>
                <span>{focus < 0 ? 'Total projects' : states[focus]}</span>
              </div>
            </div>
            <div className="status-list">
              {states.map((name, i) => (
                <button
                  key={name}
                  onClick={() => go(name)}
                  onMouseEnter={() => setFocus(i)}
                  onMouseLeave={() => setFocus(-1)}
                >
                  <i style={{ background: colors[i] }} />
                  {name} <b>{all[i + 1]}</b>
                  <span>{percents[i]}%</span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </>
  )
}
