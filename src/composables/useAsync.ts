import { ref, shallowRef } from 'vue'
import { ApiError } from '@/api'

/**
 * Laddar en resurs och håller reda på pågående/fel-läge.
 *
 * Avbryter föregående anrop vid en ny `run()`, så att ett långsamt svar för
 * t.ex. 24 h historik inte skriver över ett nyare svar för 7 dygn.
 */
export function useAsync<T>(fetcher: (signal: AbortSignal) => Promise<T>, initial: T) {
  const data = shallowRef<T>(initial)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const loaded = ref(false)

  let controller: AbortController | undefined

  async function run() {
    controller?.abort()
    const own = new AbortController()
    controller = own

    loading.value = true
    try {
      const result = await fetcher(own.signal)
      if (own.signal.aborted) return
      data.value = result
      error.value = null
      loaded.value = true
    } catch (err) {
      if (own.signal.aborted) return
      error.value =
        err instanceof ApiError
          ? err.isAuth
            ? 'Behörighet nekad (401).'
            : err.message
          : err instanceof Error
            ? err.message
            : 'Något gick fel.'
    } finally {
      if (!own.signal.aborted) loading.value = false
    }
  }

  return { data, loading, error, loaded, run, abort: () => controller?.abort() }
}
