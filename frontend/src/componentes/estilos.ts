const boton =
  'rounded-tarjeta inline-flex h-11 items-center justify-center px-5 font-medium transition-colors duration-150 disabled:opacity-60'

export const botonPrimario = `${boton} bg-primario text-superficie hover:bg-primario-fuerte active:bg-primario-fuerte`
const secundario = 'border-secundario bg-superficie text-secundario hover:bg-secundario-suave border'
export const botonSecundario = `${boton} ${secundario}`
export const botonBarra = `${secundario} h-9 rounded-lg px-3.5 text-sm font-medium transition-colors duration-150 disabled:opacity-60`
export const botonPeligro = `${boton} bg-egreso text-superficie hover:bg-egreso/90`

/** Enlaces y botones que parecen enlaces. Sin tamaño ni letra. */
export const enlace = 'text-primario hover:text-primario-fuerte font-medium hover:underline'

/** Sin tamaño: cada uso pone el suyo. */
export const campoBase =
  'rounded-tarjeta border-borde-campo bg-superficie border px-3 aria-invalid:border-egreso'
export const campoTexto = `${campoBase} h-11 w-full`

/** El signo o el texto acompañan siempre a este color. */
export const colorSaldo = (centimos: number) =>
  centimos < 0 ? 'text-egreso' : centimos > 0 ? 'text-ingreso' : ''

export const pagina = 'mx-auto max-w-5xl px-4 py-8 sm:px-6'
