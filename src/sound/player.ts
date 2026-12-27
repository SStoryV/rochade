import { get } from '../state/store.ts'
import { asset } from '../web.ts'
import { kindOf, samples, SETS, shuffler, TAKES, type Knock, type ToneSet } from './events.ts'

let ctx: AudioContext | null = null, out: GainNode | null = null, busyAt = -1, check = 0, deaf = 0, boardEnd = 0
/** Zwei Kanäle: Ein neuer Ton löst den alten desselben Kanals sanft ab, damit sich nichts überlagert. */
const now: Record<'brett' | 'menue', { src: AudioBufferSourceNode; gain: GainNode } | null> = { brett: null, menue: null }
const pick = shuffler()

export const toneSet = (): ToneSet => { const t = get().settings.tones; return t in SETS ? (t as ToneSet) : 'holz' }

let data: Float32Array<ArrayBuffer> | null = null, loading: Promise<boolean> | null = null
/** Holt die Aufnahmen. Schlägt das fehl, versucht es der nächste Ton noch einmal. */
export function loadSounds(): Promise<boolean> {
  return (loading ??= fetch(asset('sounds/holz.wav')).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); data = samples(await r.arrayBuffer()); return true }).catch(() => { loading = null; return false }))
}
let cut = new Map<string, AudioBuffer>(), cutFor: AudioContext | null = null
function buffer(kind: Knock, v: number) {
  if (cutFor !== ctx) { cut = new Map(); cutFor = ctx }
  const key = kind + v; let b = cut.get(key)
  if (!b) { const [at, n] = TAKES.takes[kind][v]; b = ctx!.createBuffer(1, n, TAKES.rate); b.copyToChannel(data!.subarray(at, at + n), 0); cut.set(key, b) }
  return b
}
// Gehör empfindet Lautstärke nicht linear, daher quadratisch.
const level = () => (Math.max(0, Math.min(100, get().settings.volume)) / 100) ** 2
/** Übernimmt den Lautstärkeregler sofort, auch für einen Ton, der gerade läuft. */
export function applyVolume() { if (ctx && out) out.gain.setTargetAtTime(level(), ctx.currentTime, 0.01) }
function wake() {
  // Töne mischen sich mit laufender Musik und achten auf den Stummschalter.
  try { const a = (navigator as { audioSession?: { type: string } }).audioSession; if (a && a.type !== 'ambient') a.type = 'ambient' } catch { /* ältere Fassungen */ }
  if (!ctx) { ctx = new AudioContext({ latencyHint: 'interactive' }); out = ctx.createGain(); out.gain.value = level(); out.connect(ctx.destination); boardEnd = 0 }
  // iOS meldet nach Anruf oder Bildschirmsperre „interrupted“ statt „suspended“.
  if (ctx.state !== 'running') {
    const c = ctx; void c.resume().catch(() => {})
    // Nach manchen Anrufen bleibt der alte Ausgang stumm. Dann beginnt beim nächsten Tippen ein neuer.
    clearTimeout(check); check = window.setTimeout(() => { if (ctx === c && c.state !== 'running' && document.visibilityState === 'visible' && ++deaf > 1) { deaf = 0; ctx = out = null; now.brett = now.menue = null; void c.close().catch(() => {}) } }, 700)
  } else deaf = 0
  void loadSounds()
}
const QUIET = new Set<Knock>(['tap', 'lift']), RESULT = new Set<Knock>(['win', 'lose', 'end']), REPLY = new Set<Knock>(['good', 'grossartig', 'brillant']), WOOD = new Set<Knock>(['move', 'lift', 'capture', 'castle', 'start', 'low', 'bad', 'tap'])
/** Spielt eine Aufnahme. Der Ergebnisklang wartet, bis die letzte Figur steht, ein Lob nur kurz. */
function start(set: ToneSet, kind: Knock, solo = false) {
  wake(); const lane = QUIET.has(kind) ? 'menue' : 'brett'; if (lane === 'brett') busyAt = performance.now()
  if (!data) { const asked = performance.now(); void loadSounds().then((ok) => { if (ok && (solo || performance.now() - asked < 400)) start(set, kind, solo) }); return }
  const c = ctx!, s = SETS[set], wood = WOOD.has(kind), rest = solo || !now.brett ? 0 : Math.max(0, boardEnd - c.currentTime + 0.05), wait = RESULT.has(kind) ? Math.min(1.3, rest) : REPLY.has(kind) ? Math.min(0.15, rest) : 0
  if (lane === 'brett') stop('menue')
  if (!wait) stop(lane)
  const src = c.createBufferSource(), gain = c.createGain(); src.buffer = buffer(kind, pick(kind))
  // Kein Mensch setzt zweimal gleich auf: winzige Unterschiede in Höhe und Stärke.
  src.playbackRate.value = (wood ? s.rate : 1) * (wood ? 0.975 + Math.random() * 0.05 : 1); gain.gain.value = wood ? 0.9 + Math.random() * 0.1 : 1
  let end: AudioNode = src; if (s.cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = s.cut; f.Q.value = 0.5; end = src.connect(f) }
  end.connect(gain).connect(out!); src.start(c.currentTime + wait); applyVolume()
  if (lane === 'brett') boardEnd = c.currentTime + wait + src.buffer.duration / src.playbackRate.value
  now[lane] = { src, gain }; src.onended = () => { if (now[lane]?.src === src) now[lane] = null }
}
function stop(lane: 'brett' | 'menue') {
  const n = now[lane]; if (!n || !ctx) return
  n.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.008); n.src.stop(ctx.currentTime + 0.05); now[lane] = null
}

export function sound(kind: Knock) { const s = get().settings; if (s.sound && s.volume > 0) start(toneSet(), kind) }
/** Hörprobe in den Einstellungen: spielt auch bei ausgeschaltetem Ton. */
export const preview = (set: ToneSet, kind: Knock) => start(set, kind, true)
export const moveSound = (san: string) => sound(kindOf(san))
/** Leises Aufnehmen einer Figur vor dem Zug. */
export const liftSound = () => { if (get().settings.lift) sound('lift') }

/** Menütöne: leise, und nur wenn der Druck auf den Knopf nicht schon selbst einen Ton auslöst. */
export function menuSounds() {
  // Safari erlaubt Ton erst nach dem Loslassen, andere Browser schon beim Drücken.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') void ctx.resume().catch(() => {}) })
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, () => { if (get().settings.sound && ctx?.state !== 'running') wake() }, { capture: true, passive: true })
  document.addEventListener('click', (e) => {
    const b = (e.target as Element).closest?.('a[href], button'); if (!b || (b as HTMLButtonElement).disabled || b.closest('[data-still]') || !get().settings.menu) return
    const t = performance.now(); setTimeout(() => { if (busyAt < t - 40) sound('tap') }, 0)
  }, { capture: true })
}

/** Ob die Aufnahmen geladen sind und ausgegeben werden. iOS gibt ihn erst nach dem ersten Tippen frei. */
export const audible = () => ctx?.state === 'running' && !!data
