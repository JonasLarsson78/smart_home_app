import { onScopeDispose, ref } from 'vue'

interface PollingOptions {
  /** Intervall i ms. 0 stänger av den tickande uppdateringen. */
  intervalMs?: number
  /** Uppdatera när fliken blir synlig igen eller fönstret får fokus. */
  onFocus?: boolean
}

/**
 * Bakgrundsuppdatering som pausar när fliken är dold.
 *
 * Varje hämtning frågar alla uttag över wifi, så att fortsätta polla en dold
 * flik skulle belasta både servern och enheterna i onödan – och på mobilen
 * dränera batteriet.
 */
export function usePolling(fn: () => unknown | Promise<unknown>, options: PollingOptions = {}) {
  const { intervalMs = 30_000, onFocus = true } = options

  const active = ref(true)
  let timer: number | undefined
  let running = false

  async function tick() {
    // Hoppa över om föregående hämtning fortfarande pågår, annars köar de upp sig.
    if (running || !active.value || document.hidden) return
    running = true
    try {
      await fn()
    } finally {
      running = false
    }
  }

  function start() {
    stop()
    if (intervalMs > 0) timer = window.setInterval(tick, intervalMs)
  }

  function stop() {
    if (timer !== undefined) {
      window.clearInterval(timer)
      timer = undefined
    }
  }

  function onVisibility() {
    if (document.hidden) {
      stop()
    } else {
      void tick() // hämta direkt – datan är rimligen inaktuell
      start()
    }
  }

  document.addEventListener('visibilitychange', onVisibility)
  if (onFocus) window.addEventListener('focus', tick)
  start()

  onScopeDispose(() => {
    stop()
    document.removeEventListener('visibilitychange', onVisibility)
    if (onFocus) window.removeEventListener('focus', tick)
  })

  return {
    active,
    refreshNow: tick,
    pause: () => {
      active.value = false
      stop()
    },
    resume: () => {
      active.value = true
      start()
    },
  }
}
