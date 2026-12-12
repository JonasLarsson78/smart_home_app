import { ref, watchEffect } from 'vue'

export type ThemeChoice = 'system' | 'dark' | 'light'

const STORAGE_KEY = 'smart-home:theme'

function read(): ThemeChoice {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v === 'dark' || v === 'light' || v === 'system') return v
  } catch {
    /* privat läge eller blockerad lagring – systemvalet duger */
  }
  return 'system'
}

const choice = ref<ThemeChoice>(read())
const systemPrefersLight = ref(false)

// En lyssnare för hela appen; `choice` är modulnivå så temat är delat state.
if (typeof window !== 'undefined' && window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: light)')
  systemPrefersLight.value = mq.matches
  mq.addEventListener('change', (e) => {
    systemPrefersLight.value = e.matches
  })
}

watchEffect(() => {
  if (typeof document === 'undefined') return
  const resolved =
    choice.value === 'system' ? (systemPrefersLight.value ? 'light' : 'dark') : choice.value

  // global.scss har mörkt som bas och ljust under [data-theme="light"].
  document.documentElement.dataset.theme = resolved

  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = resolved === 'light' ? '#f3f5f9' : '#0e1116'

  try {
    localStorage.setItem(STORAGE_KEY, choice.value)
  } catch {
    /* kan inte spara – temat gäller ändå för den här sessionen */
  }
})

export function useTheme() {
  return {
    choice,
    systemPrefersLight,
    set: (next: ThemeChoice) => {
      choice.value = next
    },
    cycle: () => {
      choice.value =
        choice.value === 'system' ? 'dark' : choice.value === 'dark' ? 'light' : 'system'
    },
  }
}
