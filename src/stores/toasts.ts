import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ToastKind = 'info' | 'success' | 'error'

export interface Toast {
  id: number
  kind: ToastKind
  message: string
}

let nextId = 1

export const useToastStore = defineStore('toasts', () => {
  const items = ref<Toast[]>([])

  function dismiss(id: number) {
    items.value = items.value.filter((t) => t.id !== id)
  }

  function push(kind: ToastKind, message: string, ttlMs = kind === 'error' ? 6000 : 3000) {
    const id = nextId++
    items.value = [...items.value, { id, kind, message }]
    window.setTimeout(() => dismiss(id), ttlMs)
    return id
  }

  return {
    items,
    dismiss,
    info: (m: string) => push('info', m),
    success: (m: string) => push('success', m),
    error: (m: string) => push('error', m),
  }
})
