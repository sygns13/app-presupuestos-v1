import { z } from '../../dominio/zod'

export const anioValido = (anio: number) => Number.isInteger(anio) && anio >= 2000 && anio <= 2099

export const esquemaPeriodo = {
  mes: z.coerce.number<string>(),
  anio: z.coerce.number<string>().refine(anioValido, 'Escribe un año entre 2000 y 2099.'),
  numMeses: z.coerce.number<string>(),
}
