import { Download, FileText, ScanText, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import { Empty, Heading, SearchField, useApp } from './context'
import { cash, fmt, shift, uid } from './model'
import { extract, readFile } from './reader'
import type { Doc, Project } from './schema'
export function Documents({ p }: { p?: Project }) {
  const { data, go, open, can } = useApp()
  const [q, setQ] = useState('')
  const list = (p ? [p] : data.projects)
    .flatMap((pr) => pr.docs.map((d) => ({ pr, d })))
    .filter(({ pr, d }) =>
      [pr.name, d.name, d.body].join(' ').toLowerCase().includes(q.toLowerCase().trim()),
    )
    .sort((a, b) => b.d.date.localeCompare(a.d.date))
  const action = can && (
    <button
      className="btn primary"
      onClick={() => open({ kind: data.projects.length ? 'doc' : 'new', p })}
    >
      <Upload size={17} />
      {data.projects.length ? 'Add document' : 'New project'}
    </button>
  )
  return (
    <>
      {!p && (
        <Heading
          title="Documents"
          sub="Read progress reports, check extracted figures and update your projects."
        >
          {action}
        </Heading>
      )}
      <section className="panel">
        {p ? (
          <div className="section-heading padded">
            <h2>Documents</h2>
            {action}
          </div>
        ) : (
          <div className="toolbar">
            <SearchField value={q} set={setQ} what="documents" />
            <small>{list.length} documents</small>
          </div>
        )}
        {!list.length ? (
          <Empty>No documents found.</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Document</th>
                  {!p && <th>Project</th>}
                  <th>Added</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map(({ pr, d }) => (
                  <tr key={d.id}>
                    <td>
                      <button className="row text-left" onClick={() => open({ kind: 'read', p: pr, d })}>
                        <span className="square kind0">
                          <FileText size={18} />
                        </span>
                        <span className="col wrap">
                          <b>{d.name}</b>
                          <small>{d.summary || 'No figures reported'}</small>
                        </span>
                      </button>
                    </td>
                    {!p && (
                      <td>
                        <button className="link text-left wrap" onClick={() => go('Project', pr)}>
                          {pr.name}
                        </button>
                      </td>
                    )}
                    <td>{fmt(d.date)}</td>
                    <td>
                      <div className="row">
                        <button className="link" onClick={() => open({ kind: 'read', p: pr, d })}>
                          Open
                        </button>
                        {can && (
                          <button
                            className="icon-btn small"
                            title="Delete document"
                            onClick={() => open({ kind: 'deleteDoc', p: pr, d })}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
export function ReadDoc({ p, d }: { p: Project; d: Doc }) {
  const { go, download } = useApp()
  const [downloadError, fail] = useState('')
  return (
    <>
      <p className="muted">
        {p.name} · {fmt(d.date)}
      </p>
      <div className="notice wrap">{d.summary || 'No extracted fields'}</div>
      <pre>{d.body}</pre>
      {downloadError && (
        <div className="error" role="alert">
          {downloadError}
        </div>
      )}
      <div className="form-actions">
        <button className="btn" onClick={() => go('Project', p)}>
          View project
        </button>
        {d.file ? (
          <button
            className="btn primary"
            onClick={() =>
              download(d.id, d.name).catch(() =>
                fail('File unavailable. Check the saved document or your connection.'),
              )
            }
          >
            <Download size={17} />
            Download
          </button>
        ) : (
          <a
            className="btn primary"
            download={d.name}
            href={'data:text/plain;charset=utf-8,' + encodeURIComponent(d.body)}
          >
            <Download size={17} />
            Download
          </a>
        )}
      </div>
    </>
  )
}
export function UploadForm({ lock }: { lock: (v: boolean) => void }) {
  const { data, today, modal, update, busy, open, guest } = useApp()
  const [id, setId] = useState(modal?.p?.id || data.projects[0].id)
  const p = data.projects.find((x) => x.id === id)!
  const [file, setFile] = useState<File>(),
    [body, setBody] = useState(''),
    [name, setName] = useState(''),
    [job, setJob] = useState(''),
    [error, setError] = useState('')
  const [fields, setFields] = useState<ReturnType<typeof extract>>(),
    [apply, setApply] = useState(false)
  async function read(f?: File) {
    if (!f) return
    setFile(undefined)
    setError('')
    setBody('')
    setName('')
    setJob('Reading…')
    setFields(undefined)
    try {
      const s = (await readFile(f, setJob)).trim()
      setFile(f)
      setName(f.name.slice(0, 195))
      setBody(s.slice(0, 9000))
      if (!s) setError('No readable text. You can type a summary below and keep the original file.')
      if (s.length > 9000)
        setError('Showing the first 9,000 characters. The original file will be preserved.')
    } catch (e) {
      setError((e as Error).message + ' You can also paste the text below.')
    } finally {
      setJob('')
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!fields) {
      setFields(extract(body))
      setError('')
      return
    }
    setError('')
    lock(true)
    setJob('Saving…')
    try {
      const docId = uid()
      const { progress, delay, spent, issue, impact } = fields
      const summary = [
        progress && progress + '% complete',
        delay && delay + ' days delayed',
        spent && cash(+spent) + ' spent',
        impact && cash(+impact) + ' cost impact',
        issue,
      ]
        .filter(Boolean)
        .join(' · ')
      const doc: Doc = {
        id: docId,
        name: name.trim() || 'Progress report ' + today + '.txt',
        date: today,
        body,
        file: !!file,
        summary,
      }
      const next = { ...p, docs: [doc, ...p.docs] }
      if (apply) {
        if (progress !== '') next.progress = +progress
        if (spent !== '') next.spent = +spent
        if (delay !== '') next.delay = +delay
        if (
          issue.trim() &&
          !p.items.some((x) => x.kind === 'Risk' && !x.done && x.title === issue.trim())
        )
          next.items = [
            ...p.items,
            {
              id: uid(),
              kind: 'Risk',
              title: issue.trim(),
              owner: p.manager,
              due: shift(today, 7),
              done: false,
            },
          ]
      }
      await update(
        next,
        apply ? 'Document saved and project updated' : 'Document saved',
        file ? { id: docId, file } : undefined,
      )
    } catch (e) {
      setError((e as Error).message)
    } finally {
      lock(false)
      setJob('')
    }
  }
  return (
    <form onSubmit={submit} className="stack">
      <label>
        Project
        <select value={id} onChange={(e) => setId(e.target.value)}>
          {data.projects.map((x) => (
            <option value={x.id} key={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      {!fields ? (
        <>
          <label className="upload">
            <Upload size={23} />
            <b>{file?.name || 'Choose a report or invoice'}</b>
            <small>PDF, DOCX, XLSX, CSV, TXT, PNG or JPG · Up to 10 MB</small>
            <input
              type="file"
              accept=".pdf,.docx,.xlsx,.csv,.md,.txt,.png,.jpg,.jpeg,.webp"
              disabled={!!job}
              onChange={(e) => read(e.target.files?.[0])}
            />
          </label>
          <small>
            {guest && 'Guest files are stored only in this browser. '}Reads up to 12 PDF pages and 9,000
            characters. Scans use English OCR. You can correct the extracted text before saving.
          </small>
          {!file && (
            <label>
              Report name
              <input
                value={name}
                maxLength={190}
                onChange={(e) => setName(e.target.value)}
                placeholder={'Progress report ' + today + '.txt'}
              />
            </label>
          )}
          <label>
            {file ? 'Report text' : 'Or paste report text'}
            <textarea
              required
              rows={5}
              maxLength={9000}
              disabled={!!job}
              placeholder={
                'Progress: 68%\nSpent: ₹240 Cr\nDelay: 6 days\nIssue: Materials have not arrived.'
              }
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="link self"
            disabled={!!job}
            onClick={() => {
              setBody(
                'Progress: 68%\nExpenditure: ₹240 Cr\nDelay: 6 days\nIssue: Steel delivery pending.\nCost impact: ₹8 lakh',
              )
              setFile(undefined)
              setName('Sample site report.txt')
            }}
          >
            Try a sample report
          </button>
        </>
      ) : (
        <>
          <div className="notice">
            Review the detected values. Blank fields leave the project unchanged. Cost impact is recorded
            separately from total spending.
          </div>
          <div className="form-grid">
            {(['progress', 'spent', 'delay', 'impact'] as const).map((key, i) => (
              <label key={key}>
                {['Progress (%)', 'Total spent (₹ Cr)', 'Delay (days)', 'Cost impact (₹ Cr)'][i]}
                <input
                  type="number"
                  min={0}
                  max={[100, 1e10, 3650, 1e10][i]}
                  step={i % 2 ? 'any' : 1}
                  value={fields[key]}
                  placeholder="Not detected"
                  onChange={(e) => setFields({ ...fields, [key]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <label>
            Issue to record as a risk
            <input
              value={fields.issue}
              maxLength={180}
              onChange={(e) => setFields({ ...fields, issue: e.target.value })}
              placeholder="No issue detected"
            />
          </label>
          <details>
            <summary>Source text</summary>
            <pre>{body}</pre>
          </details>
          <label className="option">
            <input type="checkbox" checked={apply} onChange={(e) => setApply(e.target.checked)} />
            Apply progress, spending, delay and risk to this project
          </label>
          {apply && (
            <small>
              Current values · {p.progress}% complete · {cash(p.spent)} spent · {p.delay} days delayed
            </small>
          )}
        </>
      )}
      {error && <div className="error">{error}</div>}
      <div className="form-actions">
        <button
          className="btn"
          disabled={!!job}
          type="button"
          onClick={() => (fields ? setFields(undefined) : open(null))}
        >
          {fields ? 'Back' : 'Cancel'}
        </button>
        <button className="btn primary" disabled={busy || !!job || !body.trim()}>
          <ScanText size={17} />
          {job || (fields ? (apply ? 'Save and update' : 'Save document') : 'Analyse report')}
        </button>
      </div>
    </form>
  )
}
