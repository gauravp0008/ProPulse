const loaded: Record<string, Promise<void> | undefined> = {}
function script(file: string) {
  return (loaded[file] ??= new Promise<void>((ok, fail) => {
    const s = document.createElement('script')
    if (file.endsWith('.mjs')) s.type = 'module'
    s.src = '/lib/' + file
    s.onload = () => ok()
    s.onerror = () => {
      delete loaded[file]
      fail(new Error('Reader unavailable. Paste the report text instead.'))
    }
    document.head.appendChild(s)
  }))
}
export async function readFile(file: File, log: (s: string) => void) {
  if (file.size > 10485760 || !file.size) throw Error('Select a non-empty file of up to 10 MB.')
  const ext = file.name.split('.').pop()!.toLowerCase()
  let worker: any
  async function ocr(image: File | HTMLCanvasElement) {
    log('Reading printed English with OCR…')
    await script('tesseract.min.js')
    const base = location.origin + '/lib'
    worker ??= await (window as any).Tesseract.createWorker('eng', 1, {
      workerPath: base + '/worker.min.js',
      workerBlobURL: false,
      corePath: base + '/tesseract-core-lstm.js',
      langPath: base,
      gzip: false,
      cacheMethod: 'none',
      errorHandler: () => {},
    })
    return (await worker.recognize(image)).data.text
  }
  try {
    if (ext === 'txt' || ext === 'csv' || ext === 'md') return file.text()
    if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) return await ocr(file)
    if (ext === 'docx' || ext === 'xlsx') {
      await script('fflate.js')
      const unzip = (window as any).fflate.unzipSync
      let size = 0
      const files = unzip(new Uint8Array(await file.arrayBuffer()), {
        filter: (f: any) => {
          if (!/^(word\/document|xl\/sharedStrings|xl\/worksheets\/sheet\d+)\.xml$/.test(f.name))
            return false
          size += f.originalSize
          if (size > 16000000)
            throw Error('This document is too large to unpack. Paste an excerpt instead.')
          return true
        },
      })
      const xml = (name: string) =>
        new DOMParser().parseFromString(new TextDecoder().decode(files[name]), 'application/xml')
      if (ext === 'docx')
        return Array.from(xml('word/document.xml').getElementsByTagNameNS('*', 'p'))
          .map((el) => el.textContent)
          .join('\n')
      const ss = Array.from(xml('xl/sharedStrings.xml').getElementsByTagName('si')).map(
        (el) => el.textContent,
      )
      return Object.keys(files)
        .filter((k) => k.includes('worksheets'))
        .map((k) =>
          Array.from(xml(k).getElementsByTagName('row'))
            .map((row) =>
              Array.from(row.getElementsByTagName('c'))
                .map((c) => (c.getAttribute('t') === 's' ? ss[Number(c.textContent)] : c.textContent))
                .join(' '),
            )
            .join('\n'),
        )
        .join('\n')
    }
    if (ext === 'pdf') {
      await script('pdf.min.mjs')
      const pdf = (window as any).pdfjsLib
      pdf.GlobalWorkerOptions.workerSrc = '/lib/pdf.worker.min.mjs'
      const doc = await pdf.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false })
        .promise
      const parts = []
      try {
        for (let i = 1; i <= Math.min(12, doc.numPages); i++) {
          log('Reading page ' + i + ' of ' + Math.min(12, doc.numPages) + '…')
          const page = await doc.getPage(i)
          let text = (await page.getTextContent()).items
            .map((t: any) => (t.str || '') + (t.hasEOL ? '\n' : ' '))
            .join('')
            .trim()
          if (!text) {
            const scale = Math.min(2, 2200 / Math.max(...page.view.slice(2)))
            const viewport = page.getViewport({ scale })
            const canvas = document.createElement('canvas')
            canvas.width = viewport.width
            canvas.height = viewport.height
            await page.render({ canvas, viewport }).promise
            text = await ocr(canvas)
          }
          parts.push(text)
          if (parts.join('').length > 9000) break
        }
        return parts.join('\n')
      } finally {
        await doc.destroy()
      }
    }
    throw Error('Choose a supported document or paste the report text.')
  } finally {
    worker?.terminate()
  }
}
export function extract(body: string) {
  const progress =
    body.match(
      /(?:actual\s+progress|progress|work\s+completed|completion|physical\s+progress)\b(?:\s+is|[^\d\n%]){0,16}(\d{1,3}(?:\.\d+)?)\s*%/i,
    )?.[1] ?? body.match(/(\d{1,3}(?:\.\d+)?)\s*%\s*(?:complete|progress|done|of work)/i)?.[1]
  const delay =
    body.match(/(?:delay(?:ed)?|slippage)[^\d\n]{0,15}(\d+)\s*(?:calendar )?days?/i)?.[1] ??
    body.match(/(\d+)[ -]*days?\s*(?:behind|late|delay)/i)?.[1]
  function amount(m: RegExpMatchArray | null) {
    if (!m) return ''
    const value = Number(m[1].replaceAll(',', ''))
    const unit = (m[2] || '').toLowerCase()
    return String(
      Number(
        (
          value *
          (unit.startsWith('cr') ? 1 : unit.startsWith('l') ? 0.01 : unit === 'million' ? 0.1 : 1e-7)
        ).toFixed(6),
      ),
    )
  }
  const spent = amount(
    body.match(
      /(?:total\s+spent|spent|expenditure|actual cost|cost incurred|amount paid)\b[^\d\n]{0,20}([\d,]+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|million)?/i,
    ),
  )
  const impact = amount(
    body.match(
      /(?:cost impact|additional cost|overrun|invoice amount|amount due)\b[^\d\n]{0,20}([\d,]+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|million)?/i,
    ),
  )
  const issue =
    body
      .match(/(?:issues?|risk|blocker|challenge|reason for delay)\s*[:\-–]\s*([^\n.]{2,180})/i)?.[1]
      ?.trim() || ''
  return {
    progress: progress && Number(progress) <= 100 ? String(Math.round(Number(progress))) : '',
    delay: delay && +delay <= 3650 ? delay : '',
    spent,
    impact,
    issue: /^(no(ne)?|nil|n\/a|no issues?)$/i.test(issue) ? '' : issue,
  }
}
