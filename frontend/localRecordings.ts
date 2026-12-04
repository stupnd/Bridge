/**
 * Dev server only: serves the recordings in ../data_collected/raw as JSON at
 * /__local-recordings.json, for the admin Replay page. Never part of a build, so the
 * dataset isn't published with the site (the team copy in Supabase is team-only).
 *
 * Every Collect-page export contains everything recorded so far, so the same sample
 * shows up in several files: each sample is kept once, from the export with the most frames.
 */
import fs from 'fs'
import path from 'path'
import type { Plugin } from 'vite'

const RAW_DIR = path.resolve(__dirname, '../data_collected/raw')
const ROUTE = '/__local-recordings.json'
const VIDEO_DIR = path.join(RAW_DIR, 'video')
const VIDEO_ROUTE = '/__local-video'
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
const VIDEO_TYPES: Record<string, string> = { webm: 'video/webm', mp4: 'video/mp4' }

/**
 * Sample id → its camera clip. Clips saved by the dev server are `<id>.webm` with the offset in
 * `<id>.json`; ones downloaded from the deployed site and dropped in here carry it in the name
 * (`…-<id>-offset1234.webm`).
 */
function videoIndex(): Record<string, { file: string; offset_ms: number }> {
  if (!fs.existsSync(VIDEO_DIR)) return {}
  const out: Record<string, { file: string; offset_ms: number }> = {}
  for (const f of fs.readdirSync(VIDEO_DIR)) {
    const ext = path.extname(f).slice(1).toLowerCase()
    const id = f.match(UUID)?.[0]?.toLowerCase()
    if (!id || !VIDEO_TYPES[ext]) continue
    let offset = Number(f.match(/offset(\d+)/)?.[1] ?? 0)
    const meta = path.join(VIDEO_DIR, `${id}.json`)
    if (fs.existsSync(meta)) {
      try { offset = Number(JSON.parse(fs.readFileSync(meta, 'utf8')).offset_ms) || offset } catch { /* keep */ }
    }
    out[id] = { file: f, offset_ms: offset }
  }
  return out
}
const IMU_KEYS = ['ax', 'ay', 'az', 'gx', 'gy', 'gz', 'mx', 'my', 'mz']

/** Splits one CSV line, honouring "quoted, fields" and "" escapes. */
function splitCsvLine(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++ }
      else if (c === '"') quoted = false
      else cur += c
    } else if (c === '"') quoted = true
    else if (c === ',') { out.push(cur); cur = '' }
    else cur += c
  }
  out.push(cur)
  return out
}

type Frame = { frame_idx: number; t_ms: number; raw: number[]; pct: number[]; imu: number[] }
type Sample = {
  sample_id: string; session_id: string; participant_id: string; hand: 'L' | 'R'; label: string
  sign_type: string; rep: number; window_ms: number; recorded_at: string; notes: string
  frames: Frame[]; uploaded: boolean; source_file: string
  /** The open-hand / fist calibration recorded for this session and glove, if there is one. */
  session_calibration?: { open: number[]; closed: number[] }
}

/** session_id|hand → calibration, from every asl-calibration-*.csv (later files win). */
function readCalibrations(files: string[]): Map<string, { open: number[]; closed: number[] }> {
  const out = new Map<string, { open: number[]; closed: number[] }>()
  for (const f of files) {
    const lines = fs.readFileSync(path.join(RAW_DIR, f), 'utf8').split(/\r?\n/).filter(Boolean)
    const header = splitCsvLine(lines[0])
    const col = new Map(header.map((h, i) => [h, i]))
    for (const line of lines.slice(1)) {
      const row = splitCsvLine(line)
      const get = (k: string) => Number(row[col.get(k) ?? -1])
      const open = [1, 2, 3, 4, 5].map((i) => get(`open_f${i}`))
      const closed = [1, 2, 3, 4, 5].map((i) => get(`closed_f${i}`))
      if ([...open, ...closed].some((v) => Number.isNaN(v))) continue
      out.set(`${row[col.get('session_id') ?? -1]}|${row[col.get('hand') ?? -1]}`, { open, closed })
    }
  }
  return out
}

function readFramesFile(file: string): Map<string, Sample> {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)
  const header = splitCsvLine(lines[0])
  const col = new Map(header.map((h, i) => [h, i]))
  const samples = new Map<string, Sample>()
  const num = (row: string[], key: string) => {
    const i = col.get(key)
    const v = i === undefined ? '' : row[i]
    return v === '' || v === undefined ? NaN : Number(v)
  }
  const str = (row: string[], key: string) => row[col.get(key) ?? -1] ?? ''

  for (const line of lines.slice(1)) {
    const row = splitCsvLine(line)
    // Each row fills only the glove that sent it.
    for (const hand of ['L', 'R'] as const) {
      const raw = [1, 2, 3, 4, 5].map((f) => num(row, `${hand}_raw_f${f}`))
      if (raw.some((v) => Number.isNaN(v))) continue
      const id = str(row, 'sample_id')
      const key = `${id}|${hand}`
      let s = samples.get(key)
      if (!s) {
        s = {
          sample_id: key, session_id: str(row, 'session_id'), participant_id: str(row, 'participant_id'), hand,
          label: str(row, 'label'), sign_type: str(row, 'sign_type'), rep: num(row, 'rep') || 1,
          window_ms: num(row, 'window_ms') || 0, recorded_at: str(row, 'recorded_at'), notes: str(row, 'notes'),
          frames: [], uploaded: false, source_file: path.basename(file),
        }
        samples.set(key, s)
      }
      s.frames.push({
        frame_idx: num(row, 'frame_idx'),
        t_ms: num(row, 't_ms'),
        raw,
        pct: [1, 2, 3, 4, 5].map((f) => num(row, `${hand}_pct_f${f}`) || 0),
        imu: IMU_KEYS.map((k) => num(row, `${hand}_${k}`) || 0),
      })
    }
  }
  return samples
}

function loadAll(): Sample[] {
  const best = new Map<string, Sample>()
  const all = fs.readdirSync(RAW_DIR).sort()
  const files = all.filter((f) => /^asl-frames-.*\.csv$/.test(f))
  const calibrations = readCalibrations(all.filter((f) => /^asl-calibration-.*\.csv$/.test(f)))
  for (const f of files) {
    for (const [key, s] of readFramesFile(path.join(RAW_DIR, f))) {
      const prev = best.get(key)
      if (!prev || s.frames.length > prev.frames.length) best.set(key, s)
    }
  }
  for (const s of best.values()) s.session_calibration = calibrations.get(`${s.session_id}|${s.hand}`)
  return [...best.values()]
    .filter((s) => s.frames.length > 1)
    .sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))
}

export function localRecordings(): Plugin {
  let cache: { at: number; body: string } | null = null
  return {
    name: 'local-recordings',
    apply: 'serve',
    configureServer(server) {
      // Camera clips: POST saves one for a take; GET /index.json lists them; GET /<file> plays one.
      server.middlewares.use(VIDEO_ROUTE, (req, res) => {
        try {
          const url = new URL(req.url ?? '/', 'http://local')
          if (req.method === 'POST') {
            const id = url.searchParams.get('sample') ?? ''
            const ext = url.searchParams.get('ext') === 'mp4' ? 'mp4' : 'webm'
            const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0)
            if (!UUID.test(id) || id.length !== 36) { res.statusCode = 400; res.end('bad sample id'); return }
            const chunks: Buffer[] = []
            req.on('data', (c: Buffer) => chunks.push(c))
            req.on('end', () => {
              fs.mkdirSync(VIDEO_DIR, { recursive: true })
              fs.writeFileSync(path.join(VIDEO_DIR, `${id}.${ext}`), Buffer.concat(chunks))
              fs.writeFileSync(path.join(VIDEO_DIR, `${id}.json`), JSON.stringify({ offset_ms: offset }))
              res.end('ok')
            })
            return
          }
          const name = decodeURIComponent(url.pathname.replace(/^\//, ''))
          if (name === 'index.json' || name === '') {
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify(videoIndex()))
            return
          }
          // Only plain file names from the video folder.
          const file = path.join(VIDEO_DIR, path.basename(name))
          const type = VIDEO_TYPES[path.extname(file).slice(1).toLowerCase()]
          if (!type || !fs.existsSync(file)) { res.statusCode = 404; res.end(); return }
          const size = fs.statSync(file).size
          // Range requests, so the browser can seek in the clip.
          const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '')
          res.setHeader('Content-Type', type)
          res.setHeader('Accept-Ranges', 'bytes')
          if (range) {
            const start = range[1] ? Number(range[1]) : 0
            const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
            res.statusCode = 206
            res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
            res.setHeader('Content-Length', end - start + 1)
            fs.createReadStream(file, { start, end }).pipe(res)
          } else {
            res.setHeader('Content-Length', size)
            fs.createReadStream(file).pipe(res)
          }
        } catch (err) {
          res.statusCode = 500
          res.end(String(err))
        }
      })
      server.middlewares.use(ROUTE, (_req, res) => {
        try {
          // New exports dropped into raw/ show up on the next load.
          const latest = Math.max(0, ...fs.readdirSync(RAW_DIR).map((f) => fs.statSync(path.join(RAW_DIR, f)).mtimeMs))
          if (!cache || cache.at < latest) cache = { at: latest, body: JSON.stringify({ samples: loadAll() }) }
          res.setHeader('Content-Type', 'application/json')
          res.end(cache.body)
        } catch (err) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: String(err) }))
        }
      })
    },
  }
}
