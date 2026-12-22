import { useSyncExternalStore } from 'react'

type InstallEvent = Event & { prompt(): Promise<unknown> }

const state = { install: undefined as InstallEvent | undefined, waiting: undefined as ServiceWorker | undefined }
const listeners = new Set<() => void>()
let version = 0
const changed = () => (version++, listeners.forEach((l) => l()))

const standalone = matchMedia('(display-mode: standalone)')
export const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  state.install = e as InstallEvent
  changed()
})
addEventListener('appinstalled', () => { state.install = undefined; changed() })
standalone.addEventListener('change', changed)

export async function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const reg = await navigator.serviceWorker.register('/sw.js')
  const ready = (w: ServiceWorker | null) => { if (w && reg.active) { state.waiting = w; changed() } }
  ready(reg.waiting)
  reg.addEventListener('updatefound', () => {
    const w = reg.installing
    w?.addEventListener('statechange', () => w.state === 'installed' && ready(w))
  })
  // Installed apps can stay open for days, so look for updates whenever someone comes back.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') reg.update().catch(() => {})
  })
}

/** The only place the app reloads itself, and only because someone tapped Update in this window. */
function applyUpdate() {
  const w = state.waiting
  if (!w) return
  w.addEventListener('statechange', () => w.state === 'activated' && location.reload())
  w.postMessage({ type: 'SKIP_WAITING' })
}

export function usePwa() {
  useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => version)
  const installed = standalone.matches || (navigator as { standalone?: boolean }).standalone === true
  const { install, waiting } = state
  return {
    /** How this browser can install the app, if it can. */
    installBy: installed ? undefined : install ? ('button' as const) : isIos ? ('share menu' as const) : undefined,
    async promptInstall() {
      await install?.prompt()
      state.install = undefined // each event works once; the browser sends another if it was declined
      changed()
    },
    update: waiting && applyUpdate,
  }
}
