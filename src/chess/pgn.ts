import { GameTree, START_FEN, type Node } from './tree.ts'

export interface PgnGame { headers: Record<string, string>; tree: GameTree; result: string }
const NAG: Record<string, number> = { '!': 1, '?': 2, '!!': 3, '??': 4, '!?': 5, '?!': 6 }
export const NAG_TEXT: Record<number, string> = { 1: '!', 2: '?', 3: '!!', 4: '??', 5: '!?', 6: '?!' }

/** Liest eine oder mehrere Partien einschließlich verschachtelter Varianten. */
export function parsePgn(src: string): PgnGame[] {
  const text = src.replace(/^\uFEFF/, '').replace(/\r/g, ''), games: PgnGame[] = []
  let headers: Record<string, string> = {}, tree: GameTree | null = null, node!: Node, stack: Node[] = [], result = '*'
  const flush = () => { if (tree) games.push({ headers, tree, result }); headers = {}; tree = null; stack = []; result = '*' }
  const ensure = () => { if (!tree) { tree = new GameTree(headers.FEN || START_FEN); node = tree.root } return tree }
  const re = /\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]|\{([^}]*)\}|;([^\n]*)|(\()|(\))|\$(\d+)|(1-0|0-1|1\/2-1\/2|\*)|\d+\.+|([^\s(){}[\];$]+)/g
  for (const m of text.matchAll(re)) {
    if (m[1]) { if (tree) flush(); headers[m[1]] = m[2].replace(/\\(.)/g, '$1') }
    else if (m[3] !== undefined || m[4] !== undefined) { ensure(); const t = (m[3] ?? m[4]).replace(/\[%[^\]]*\]/g, '').replace(/\s+/g, ' ').trim(); if (t) node.comment = node.comment ? node.comment + ' ' + t : t }
    else if (m[5]) { ensure(); if (!node.parent) throw new Error('Variante ohne vorherigen Zug'); stack.push(node); node = node.parent }
    else if (m[6]) { const back = stack.pop(); if (!back) throw new Error('Klammer ohne Anfang'); node = back }
    else if (m[7]) { ensure(); node.nag = +m[7] }
    else if (m[8]) { ensure(); result = m[8]; if (!stack.length) flush() }
    else if (m[9]) {
      const t = ensure(), s = m[9].match(/^(.*?)([!?]{1,2})?$/)!
      if (!s[1]) continue
      const san = s[1].replace(/0-0-0/, 'O-O-O').replace(/0-0/, 'O-O')
      if (/^(e\.p\.|--)$/.test(san)) continue
      const n = t.add(node, san)
      if (!n) throw new Error(`Zug "${m[9]}" ist nach Halbzug ${node.ply} nicht legal`)
      node = n; if (s[2]) n.nag = NAG[s[2]]
    }
  }
  if (tree) flush()
  return games
}

export function toPgn(tree: GameTree, headers: Record<string, string> = {}, result = '*') {
  const h: Record<string, string> = { Event: 'Rochade', Site: '?', Date: '????.??.??', Round: '-', White: '?', Black: '?', ...headers, Result: result }
  if (tree.root.fen !== START_FEN) { h.SetUp = '1'; h.FEN = tree.root.fen }
  const out: string[] = []
  const no = (n: Node, force: boolean) => n.ply % 2 ? `${(n.ply + 1) / 2}. ` : force ? `${n.ply / 2}... ` : ''
  const one = (n: Node, force: boolean) => { out.push(no(n, force) + n.san + (n.nag ? ` $${n.nag}` : '')); if (n.comment) out.push(`{${n.comment.replace(/[{}]/g, '')}}`) }
  const walk = (p: Node, force: boolean) => {
    const [main, ...vars] = p.children
    if (!main) return
    one(main, force)
    for (const v of vars) { out.push('('); one(v, true); walk(v, !!v.comment); out.push(')') }
    walk(main, vars.length > 0 || !!main.comment)
  }
  if (tree.root.comment) out.push(`{${tree.root.comment}}`)
  walk(tree.root, true); out.push(result)
  const esc = (s: string) => s.replace(/(["\\])/g, '\\$1')
  return Object.entries(h).map(([k, v]) => `[${k} "${esc(v)}"]`).join('\n') + '\n\n' + out.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')').replace(/(.{1,78})(\s|$)/g, '$1\n').trim() + '\n'
}
