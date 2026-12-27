import { useEffect, useState } from 'react'
import { update, useStore, type FullArea } from './state/store.ts'

const PHONE = '(max-width: 820px), (max-height: 500px)'
function usePhone() {
  const [on, set] = useState(() => matchMedia(PHONE).matches)
  useEffect(() => { const m = matchMedia(PHONE), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return on
}
const leave = () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}) }
/** Vollbild: nur Brett, Namen, Uhren und Knöpfe. Am PC füllt es zusätzlich den ganzen Bildschirm, das iPhone erlaubt das nur der installierten App. */
export function useFull(area: FullArea, able = true) {
  const phone = usePhone(), on = useStore().settings.full[area] ?? (phone && area !== 'ansehen'), full = able && on
  useEffect(() => { if (!full) leave() }, [full])
  useEffect(() => leave, [])
  const toggle = () => { update((s) => { s.settings.full = { ...s.settings.full, [area]: !on } }); if (!on && !phone) void document.documentElement.requestFullscreen?.().catch(() => {}) }
  return [full, toggle] as const
}
