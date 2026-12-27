import { asset, WEB } from '../web.ts'
import { Chess } from 'chess.js'
import { parseInfo, type EngineLine, type Level } from './uci.ts'
import { computerMove } from './computer.ts'

export interface Analysis { lines: EngineLine[]; best: string | null; nps?: number }
export interface SearchOptions { depth?: number; movetime?: number; infinite?: boolean; multipv?: number; moves?: string[]; signal?: AbortSignal; onUpdate?: (a: Analysis) => void; elo?: number }

/** Ein Stockfish-Worker. Suchen laufen strikt nacheinander, ein Abbruch beendet die laufende Suche sauber. */
class Engine {
  private worker: Worker | null = null
  private listener: (l: string) => void = () => {}
  private chain: Promise<unknown> = Promise.resolve()
  private ready: Promise<void> | null = null
  /** Zuletzt gesendete Einstellungen. Threads und Hash legt Stockfish bei jedem Setzen neu an, das kostet spürbar Zeit. */
  private applied = new Map<string, string>()
  /** Beendet die laufende Suche, wenn der Worker abstürzt. */
  private crash: ((e: Error) => void) | null = null
  threads = Math.max(1, Math.min(6, Math.floor((navigator.hardwareConcurrency || 2) / 2)))
  hash = WEB ? 32 : 128
  readonly multi = !WEB && typeof SharedArrayBuffer !== 'undefined' && globalThis.crossOriginIsolated

  configure(threads: number, hash: number) { this.threads = threads; this.hash = WEB ? Math.min(32, hash) : hash }

  private boot() {
    const file = asset(`engine/stockfish-19-lite${this.multi ? '' : '-single'}`)
    return (this.ready ??= this.start(() => new Worker(file + '.js')).catch(async (e) => {
      if (!WEB) throw e
      // Manche Rahmen erlauben Worker nur aus Blob-Adressen. Der Anker nennt Stockfish die Adresse der WASM-Datei.
      const [js, wasm] = await Promise.all(['.js', '.wasm'].map(async (x) => URL.createObjectURL(await (await fetch(file + x)).blob())))
      return this.start(() => new Worker(js + '#' + encodeURIComponent(wasm)))
    }).catch((e) => { this.ready = null; throw e }))
  }
  private start(make: () => Worker) {
    return new Promise<void>((res, rej) => {
      const w = make()
      const fail = (m: string) => { const e = new Error(m), up = this.worker === w; if (up) this.worker = null; w.terminate(); rej(e); if (up) { this.crash?.(e); this.crash = null } }
      const timer = setTimeout(() => fail('Stockfish antwortet nicht.'), 30000)
      this.worker = w; this.applied = new Map()
      w.onmessage = (e) => { if (typeof e.data === 'string') for (const l of e.data.split('\n')) this.listener(l) }
      w.onerror = (e) => { clearTimeout(timer); fail('Stockfish konnte nicht geladen werden. ' + (e.message ?? '')) }
      this.listener = (l) => { if (l.startsWith('uciok')) { clearTimeout(timer); res() } }
      w.postMessage('uci')
    })
  }

  search(fen: string, o: SearchOptions = {}): Promise<Analysis> {
    const job = this.chain.then(() => this.run(fen, o))
    this.chain = job.catch(() => {})
    return job
  }

  private async run(fen: string, o: SearchOptions): Promise<Analysis> {
    if (o.signal?.aborted) return { lines: [], best: null }
    await this.boot()
    // Ein Worker, der zwischendurch abgestürzt ist, wird neu gestartet.
    if (!this.worker) { this.ready = null; await this.boot() }
    try { return await this.go(fen, o) } catch (e) { if (o.signal?.aborted) return { lines: [], best: null }; if ((e as Error).name !== 'Stumm') throw e }
    // iOS beendet Worker im Hintergrund, ohne es zu melden. Ein zweiter Anlauf beginnt mit einem neuen.
    this.ready = null; await this.boot(); return this.go(fen, o)
  }

  private go(fen: string, o: SearchOptions): Promise<Analysis> | Analysis {
    const w = this.worker!, c = new Chess(fen)
    for (const u of o.moves ?? []) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    if (!c.moves().length || o.signal?.aborted) return { lines: [], best: null }
    const opts = [this.multi ? `Threads ${this.threads}` : '', `Hash ${this.hash}`, `MultiPV ${o.multipv ?? 1}`, `UCI_LimitStrength ${!!o.elo}`, o.elo ? `UCI_Elo ${o.elo}` : ''].filter(Boolean)
    for (const x of opts) { const i = x.lastIndexOf(' '), k = x.slice(0, i), v = x.slice(i + 1); if (this.applied.get(k) !== v) { w.postMessage(`setoption name ${k} value ${v}`); this.applied.set(k, v) } }
    return new Promise((res, rej) => {
      const a: Analysis = { lines: [], best: null }, turn = c.turn()
      let raf = 0
      const push = () => { raf = 0; o.onUpdate?.({ ...a, lines: a.lines.filter(Boolean) }) }
      const stop = () => w.postMessage('stop')
      // Gezählt wird nur, solange die App sichtbar ist. Eine endliche Suche meldet sich sonst laufend.
      let still = 0
      const pulse = setInterval(() => { if (document.visibilityState === 'visible' && (!o.infinite || o.signal?.aborted) && ++still > (o.movetime ? 15 + o.movetime / 1000 : (o.depth ?? 99) <= 12 ? 15 : 45)) { this.worker = null; w.terminate(); this.crash = null; const e = new Error('Stockfish antwortet nicht.'); e.name = 'Stumm'; end(); rej(e) } }, 1000)
      const end = () => { clearInterval(pulse); clearTimeout(raf); o.signal?.removeEventListener('abort', stop) }
      this.crash = (e) => { end(); rej(e) }
      o.signal?.addEventListener('abort', stop)
      this.listener = (l) => {
        still = 0; const i = parseInfo(l, turn)
        if (i) { a.lines[i.idx] = i.line; a.nps = i.nps ?? a.nps; if (o.onUpdate && !raf) raf = window.setTimeout(push, 80) }
        else if (l.startsWith('bestmove')) {
          end(); this.listener = () => {}; this.crash = null
          const b = l.split(' ')[1]; a.best = b && b !== '(none)' ? b : null; a.lines = a.lines.filter(Boolean)
          if (!o.signal?.aborted) o.onUpdate?.({ ...a })
          res(a)
        }
      }
      w.postMessage(`position fen ${fen}${o.moves?.length ? ' moves ' + o.moves.join(' ') : ''}`)
      w.postMessage(o.infinite ? 'go infinite' : o.depth ? `go depth ${o.depth}` : `go movetime ${o.movetime ?? 800}`)
    })
  }

  /** Zug eines Gegners der gewählten Stärke. Liefert immer einen legalen Zug oder einen Fehler, null nur nach einem Abbruch. */
  play(fen: string, moves: string[], lv: Level, signal?: AbortSignal) { return computerMove((o) => this.search(fen, o), fen, moves, lv, signal) }
}
export const engine = new Engine()
