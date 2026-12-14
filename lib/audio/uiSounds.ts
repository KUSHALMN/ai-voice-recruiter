/**
 * Lightweight Web Audio API tactile UI sound synthesizer.
 * Plays a crisp, zero-latency "tik" sound on button/touch interactions
 * without requiring external audio file downloads.
 */

let sharedAudioCtx: AudioContext | null = null
let lastTikAt = 0

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return null
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx()
  }
  return sharedAudioCtx
}

/**
 * Plays a short, crisp "tik" tactile click sound.
 */
export function playButtonTik(): void {
  if (typeof window === 'undefined') return
  try {
    if (localStorage.getItem('aira_sound_enabled') === 'false') return

    const nowMs = performance.now()
    if (nowMs - lastTikAt < 35) return
    lastTikAt = nowMs

    const ctx = getAudioContext()
    if (!ctx) return

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(1450, now)
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.018)

    gain.gain.setValueAtTime(0.08, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.022)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    osc.stop(now + 0.024)
  } catch {
    // Ignore audio errors when autoplay/audio hardware is unavailable
  }
}
