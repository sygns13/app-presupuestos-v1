import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom no los implementa. Las pruebas de `dominio` corren sin ventana.
if (typeof window !== 'undefined') {
  window.matchMedia ??= (media) =>
    Object.assign(new EventTarget(), { media, matches: false }) as unknown as MediaQueryList
  window.scrollTo = () => undefined
  window.ResizeObserver ??= class {
    constructor(private readonly avisar: ResizeObserverCallback) {}
    observe() {
      const medida = { contentRect: { width: 800 } } as ResizeObserverEntry
      this.avisar([medida], this as unknown as ResizeObserver)
    }
    unobserve() {}
    disconnect() {}
  }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
