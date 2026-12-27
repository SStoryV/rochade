/** Ansage mit der Stimme des Geräts. Ohne deutsche Stimme bleibt es still, damit nichts falsch vorgelesen wird. */
const synth = () => (typeof speechSynthesis === 'undefined' ? null : speechSynthesis)
const voice = () => { const v = synth()?.getVoices() ?? []; return v.find((x) => x.lang.startsWith('de') && x.localService) ?? v.find((x) => x.lang.startsWith('de')) }
export function speak(text: string, volume = 1) {
  const s = synth(), v = voice(); if (!s || !v) return false
  const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 0.95; u.volume = volume; s.cancel(); s.speak(u); return true
}
/** iOS erlaubt Sprache erst, nachdem ein Tippen sie einmal gestartet hat. */
export function unlockSpeech() { const s = synth(); if (!s) return; s.getVoices(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; s.speak(u) }
export const canSpeak = () => !!voice()
