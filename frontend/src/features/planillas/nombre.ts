import { z } from '../../dominio/zod'

export const nombrePlanilla = z
  .string()
  .transform((v) => v.replace(/\s+/g, ' ').trim())
  .pipe(z.string().min(1, 'Escribe un nombre.').max(100, 'Usa como máximo 100 caracteres.'))
