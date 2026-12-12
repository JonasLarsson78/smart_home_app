import { onScopeDispose, ref, watch, type Ref } from 'vue'

/**
 * Följer ett elements renderade storlek.
 *
 * Diagrammen ritas i riktiga pixlar istället för att skalas via viewBox –
 * en skalad SVG förvränger både linjetjocklek och text, och antalet
 * axelmarkeringar måste kunna anpassas till bredden på en telefon.
 */
export function useElementSize(target: Ref<HTMLElement | null | undefined>) {
  const width = ref(0)
  const height = ref(0)

  let observer: ResizeObserver | undefined

  function measure(el: HTMLElement) {
    const rect = el.getBoundingClientRect()
    width.value = rect.width
    height.value = rect.height
  }

  watch(
    target,
    (el) => {
      observer?.disconnect()
      if (!el) {
        width.value = 0
        height.value = 0
        return
      }
      measure(el)
      observer = new ResizeObserver((entries) => {
        const box = entries[0]?.contentRect
        if (box) {
          width.value = box.width
          height.value = box.height
        }
      })
      observer.observe(el)
    },
    { immediate: true, flush: 'post' },
  )

  onScopeDispose(() => observer?.disconnect())

  return { width, height }
}
