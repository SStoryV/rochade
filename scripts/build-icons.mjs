// Baut src/components/icons.tsx: zweifarbige Symbole für Bereiche, kräftige einfarbige für Bedienelemente.
// Vorlage ist Phosphor Icons (MIT). Die Schachfiguren sind eigene Zeichnungen im selben Raster (256 × 256, Linie 16).
import { readFileSync, writeFileSync } from 'node:fs'
const read = (n, w) => readFileSync(new URL(`../node_modules/@phosphor-icons/core/assets/${w}/${n}${w === 'regular' ? '' : '-' + w}.svg`, import.meta.url), 'utf8')
const paths = (svg) => [...svg.matchAll(/<path d="([^"]+)"( opacity="[^"]+")?/g)].map((m) => [m[1], !!m[2]])

/** Bereiche und Aussagen: zweifarbig, dazu gefüllt für den aktiven Zustand. */
const DUO = { House: 'house', Dumbbell: 'barbell', Puzzle: 'puzzle-piece', BookOpen: 'book-open-text', Flag: 'flag-banner', GraduationCap: 'graduation-cap', Trophy: 'trophy', Target: 'target', Timer: 'timer', Brain: 'brain', Scale: 'scales', Crosshair: 'crosshair-simple', Layers: 'cards-three', EyeOff: 'eye-slash', Eye: 'eye', RotateCcw: 'clock-counter-clockwise', Microscope: 'microscope', ScrollText: 'scroll', Chart: 'chart-line-up', Paintbrush: 'palette', ClipboardCheck: 'seal-check', Settings: 'gear-six', Menu: 'squares-four', Search: 'magnifying-glass', Flame: 'flame', Castle: 'castle-turret', Crown: 'crown', Star: 'star', Award: 'medal', CalendarDays: 'calendar-dots', Compass: 'compass', Drama: 'mask-happy', Gauge: 'gauge', Handshake: 'handshake', Heart: 'heart', Library: 'books', Lightbulb: 'lightbulb', MessageSquareText: 'chat-text', Rocket: 'rocket-launch', ScanEye: 'scan', Shield: 'shield', ShieldAlert: 'shield-warning', ShieldCheck: 'shield-check', Sun: 'sun', Users: 'users', Zap: 'lightning', TriangleAlert: 'warning', TrendingUp: 'trend-up', TrendingDown: 'trend-down', Checkerboard: 'checkerboard', Music: 'music-notes', Strategy: 'strategy', FolderOpen: 'folder-open', Cloud: 'cloud-slash', Moon: 'moon', Sparkle: 'sparkle', Hourglass: 'hourglass-medium', Path: 'path', ThumbsUp: 'thumbs-up', Lock: 'lock-simple' }
/** Bedienelemente: kräftige Linie, ruhig und klein gut lesbar. */
const BOLD = { ArrowLeft: 'arrow-left', ArrowRight: 'arrow-right', ArrowUpToLine: 'arrow-line-up', Blocks: 'stack', Check: 'check', ChevronDown: 'caret-down', ChevronFirst: 'caret-line-left', ChevronLast: 'caret-line-right', ChevronLeft: 'caret-left', ChevronRight: 'caret-right', CircleAlert: 'warning-circle', Copy: 'copy', Download: 'download-simple', Eraser: 'eraser', FlipVertical2: 'arrows-down-up', GitBranch: 'git-branch', LayoutGrid: 'grid-four', ListChecks: 'list-checks', LoaderCircle: 'circle-notch', Maximize2: 'corners-out', Minimize2: 'corners-in', MoveUpRight: 'arrow-up-right', Pause: 'pause', Play: 'play', Plus: 'plus', Printer: 'printer', RefreshCw: 'arrows-clockwise', Repeat: 'arrow-counter-clockwise', Save: 'floppy-disk', Shuffle: 'shuffle', Speech: 'speaker-high', Trash2: 'trash', Undo2: 'arrow-u-up-left', Upload: 'upload-simple', Volume2: 'speaker-high', VolumeX: 'speaker-slash', X: 'x', Minus: 'minus', Equals: 'equals', Question: 'question', Dots: 'dots-three', Funnel: 'funnel-simple', Keyboard: 'keyboard' }

/** Eigene Figuren: [Fläche für den zweiten Ton, Umriss als Linie]. */
const line = (d) => `<path d="${d}" fill="none" stroke="currentColor" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />`
const PAWN = 'M128 24a36 36 0 0 1 20 66h12a8 8 0 0 1 0 16h-10c2 34 12 56 32 74a14 14 0 0 1 4 10v6H70v-6a14 14 0 0 1 4-10c20-18 30-40 32-74H96a8 8 0 0 1 0-16h12a36 36 0 0 1 20-66Z', FOOT = 'M56 232a12 12 0 0 1-12-12v-12a12 12 0 0 1 12-12h144a12 12 0 0 1 12 12v12a12 12 0 0 1-12 12Z'
const KNIGHT = 'M76 196c2-34 22-52 46-70-14 6-28 9-42 20-10 8-22 6-28-4l-8-14c-4-7-2-15 3-20l33-40 10-36c20 2 32 8 40 18 44 6 66 44 66 92 0 22-4 40-12 54Z'
const OWN = { Pawn: [PAWN + FOOT, line('M128 24a36 36 0 0 1 20 66h12a8 8 0 0 1 0 16h-64a8 8 0 0 1 0-16h12a36 36 0 0 1 20-66ZM106 108c-2 34-14 58-34 76M150 108c2 34 14 58 34 76') + line(FOOT)], Knight: [KNIGHT + FOOT, line(KNIGHT) + line(FOOT) + '<path d="M112 88a10 10 0 1 0-10-10 10 10 0 0 0 10 10Z" />'] }

const out = [`// Erzeugt von scripts/build-icons.mjs. Nicht von Hand ändern.
import type { ComponentType, SVGProps } from 'react'
export interface IconProps extends SVGProps<SVGSVGElement> { size?: number; /** gefüllt statt zweifarbig */ solid?: boolean }
export type Icon = ComponentType<IconProps>
const Svg = ({ size = 24, solid: _, ...p }: IconProps) => <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden={p['aria-label'] ? undefined : true} {...p} />
const duo = (tone: string, line: string, full: string): Icon => (p) => <Svg {...p}>{p.solid ? <path d={full} /> : <><path d={tone} className="tone" /><path d={line} /></>}</Svg>
const one = (d: string): Icon => (p) => <Svg {...p}><path d={d} /></Svg>`]
for (const [n, f] of Object.entries(DUO)) { const p = paths(read(f, 'duotone')), t = p.filter((x) => x[1]).map((x) => x[0]).join(''), l = p.filter((x) => !x[1]).map((x) => x[0]).join(''), s = paths(read(f, 'fill')).map((x) => x[0]).join(''); if (!t || !l || !s) throw new Error(f); out.push(`export const ${n} = duo('${t}', '${l}', '${s}')`) }
for (const [n, f] of Object.entries(BOLD)) { const d = paths(read(f, 'bold')).map((x) => x[0]).join(''); if (!d) throw new Error(f); out.push(`export const ${n} = one('${d}')`) }
for (const [n, [a, l]] of Object.entries(OWN)) out.push(`export const ${n}: Icon = (p) => <Svg {...p}>{p.solid ? <path d="${a}" /> : <><path d="${a}" className="tone" />${l}</>}</Svg>`)
out.push(`export const Swords = Pawn, Route = Knight, ChartNoAxesColumn = Chart`)
writeFileSync(new URL('../src/components/icons.tsx', import.meta.url), out.join('\n') + '\n')
console.log(Object.keys(DUO).length + Object.keys(BOLD).length + 2, 'Symbole')
