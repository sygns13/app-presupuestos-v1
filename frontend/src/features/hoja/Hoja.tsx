import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'
import {
  copiarASiguientes,
  insertarConcepto,
  quitarConcepto,
  reemplazarMeses,
  type Concepto,
} from '../../dominio/hoja'
import { mesDe } from '../../dominio/fecha'
import { describirPeriodo, mesLargo, mesesDelPeriodo, type Mes } from '../../dominio/periodo'
import type { Planilla } from '../planillas/api'
import type { AlmacenHoja } from './almacen'
import { AvisoDeshacer } from './AvisoDeshacer'
import { CabeceraHoja } from './CabeceraHoja'
import { DetalleCelda } from './DetalleCelda'
import { TablaConceptos, type AccionesFila } from './TablaConceptos'

type Aviso = { id: number; texto: string; deshacer: () => void }

/** `planilla` aporta lo que no se edita aquí: periodo y moneda. */
export function Hoja({ almacen, planilla }: { almacen: AlmacenHoja; planilla: Planilla }) {
  const foto = useSyncExternalStore(almacen.suscribir, almacen.leer)
  const { mes_inicio, num_meses, moneda } = planilla
  const meses = useMemo(() => mesesDelPeriodo(mes_inicio, num_meses), [mes_inicio, num_meses])
  const [abierta, setAbierta] = useState<{ conceptoId: string; mes: Mes } | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const cerrarAviso = useCallback(() => setAviso(null), [])
  const cerrarDetalle = useCallback(() => setAbierta(null), [])

  const acciones = useMemo<AccionesFila>(() => {
    const avisar = (texto: string, deshacer: () => void) =>
      setAviso((previo) => ({ id: (previo?.id ?? 0) + 1, texto, deshacer }))
    return {
      abrirDetalle: (conceptoId, mes) => setAbierta({ conceptoId, mes }),
      copiar: (concepto, mes) => {
        const siguientes = meses.filter((m) => m > mes)
        // Se lee del almacén: el detalle pudo cambiarlo justo antes.
        const antes = almacen.leer().hoja.conceptos.find((c) => c.id === concepto.id)
        const previas = antes?.lineas.filter((l) => siguientes.includes(mesDe(l.fecha))) ?? []
        almacen.cambiar((h) => copiarASiguientes(h, concepto.id, mes, meses))
        avisar(`Se copió ${mesLargo(mes)} a los meses siguientes`, () =>
          almacen.cambiar((h) => reemplazarMeses(h, concepto.id, siguientes, previas)),
        )
      },
      eliminar: (concepto) => {
        const posicion = almacen.leer().hoja.conceptos.findIndex((c) => c.id === concepto.id)
        almacen.cambiar((h) => quitarConcepto(h, concepto.id))
        avisar(`Se eliminó ${concepto.nombre || 'el concepto'}`, () =>
          almacen.cambiar((h) => insertarConcepto(h, concepto, posicion)),
        )
      },
    }
  }, [almacen, meses])

  const { conceptos } = foto.hoja
  const enDetalle = abierta && conceptos.find((c) => c.id === abierta.conceptoId)

  return (
    <>
      <CabeceraHoja
        almacen={almacen}
        foto={foto}
        periodo={describirPeriodo(mes_inicio, num_meses)}
        moneda={moneda}
      />
      {/* Altura reservada: si el aviso moviera la tabla, el clic que lo provoca fallaría. */}
      <div className="my-2 min-h-10 sm:min-h-5">
        <p role="alert" className="text-egreso line-clamp-2 text-sm sm:line-clamp-1">
          {foto.avisos[0]}
          {foto.avisos.length > 1 && ` (y ${foto.avisos.length - 1} más)`}
        </p>
      </div>
      <div className="space-y-6">
        <TablaConceptos
          almacen={almacen}
          tipo="INGRESO"
          conceptos={conceptos}
          meses={meses}
          acciones={acciones}
        />
        <Egresos conceptos={conceptos.filter((c) => c.tipo === 'EGRESO')} />
      </div>
      {abierta && enDetalle && (
        <DetalleCelda
          key={`${abierta.conceptoId}/${abierta.mes}`}
          almacen={almacen}
          concepto={enDetalle}
          mes={abierta.mes}
          moneda={moneda}
          alCopiar={
            abierta.mes === meses.at(-1)
              ? undefined
              : () => acciones.copiar(enDetalle, abierta.mes)
          }
          alCerrar={cerrarDetalle}
        />
      )}
      {aviso && (
        <AvisoDeshacer
          key={aviso.id}
          texto={aviso.texto}
          alDeshacer={aviso.deshacer}
          alCerrar={cerrarAviso}
        />
      )}
    </>
  )
}

/** Solo lectura hasta S4. */
function Egresos({ conceptos }: { conceptos: Concepto[] }) {
  return (
    <section
      aria-labelledby="egresos"
      className="rounded-tarjeta border-borde bg-superficie border px-4 py-3"
    >
      <h2 id="egresos" className="font-semibold">
        Egresos
      </h2>
      <p className="text-texto-suave mt-1 text-sm">Pronto podrás anotarlos aquí.</p>
      <ul className="mt-3 flex flex-wrap gap-2 text-sm">
        {conceptos.map((c) => (
          <li key={c.id} className="bg-fondo rounded-md px-2.5 py-1 wrap-anywhere">
            {c.nombre}
          </li>
        ))}
      </ul>
    </section>
  )
}
