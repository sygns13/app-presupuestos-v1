import type { ReactNode } from 'react'

export function PantallaCentrada({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6 py-12">
      <img src="/icono.svg" alt="" className="size-12" />
      {children}
    </main>
  )
}
