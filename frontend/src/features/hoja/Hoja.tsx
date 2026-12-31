import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  copiarASiguientes,
  insertarConcepto,
  quitarConcepto,
  reemplazarMeses,
} from '../../dominio/hoja'
import { useMovil } from '../../componentes/useMovil'
import { useTitulo } from '../../componentes/useTitulo'
import { calcularBalance } from '../../dominio/balance'
import { mesDe } from '../../dominio/fecha'
import { columnasPorMes } from '../../dominio/grafico'
import { mesActual, mesLargo, type Mes } from '../../dominio/periodo'
import { SeccionGrafico } from '../grafico/SeccionGrafico'
import { useImprimir } from '../impresion/useImprimir'
import type { Planilla } from '../planillas/api'
import type { AlmacenHoja } from './almacen'
import { AvisoDeshacer } from './AvisoDeshacer'
import { CabeceraHoja } from './CabeceraHoja'
import { CambiarPeriodo } from './CambiarPeriodo'
import { DetalleCelda } from './DetalleCelda'
import { SelectorMes } from './SelectorMes'
import { TablaHoja, type AccionesFila } from './TablaHoja'

/** `meses`: el periodo al avisar. Si cambia, deshacer podría traer importes de fuera. */
type Aviso = { id: number; texto: string; deshacer: () => void; meses: Mes[] }

type Props = { almacen: AlmacenHoja; planilla: Pick<Planilla, 'id' | 'moneda'> }

export function Hoja({ almacen, planilla: { id, moneda } }: Props) {
  const foto = useSyncExternalStore(almacen.suscribir, almacen.leer)
  const { meses } = foto
  const { conceptos, saldoInicial } = foto.hoja
  const balance = useMemo(
    () => calcularBalance({ conceptos, saldoInicial }, meses),
    [conceptos, saldoInicial, meses],
  )
  const { imprimir, guardando, error: errorImprimir, olvidarError } = useImprimir()
  const sinGuardar = foto.estado.tipo !== 'guardado' || foto.avisos.length > 0
  useEffect(() => {
    if (errorImprimir && !sinGuardar) olvidarError()
  }, [errorImprimir, sinGuardar, olvidarError])
  useTitulo(foto.hoja.nombre)
  const [conGrafico, setConGrafico] = useState(false)
  const [elegido, setElegido] = useState<Mes | null>(null)
  const candidatos = [elegido, mesActual(), meses[0]!]
  const mesVisible = useMovil() ? candidatos.find((m) => m && meses.includes(m))! : null
  const [cambiaPeriodo, setCambiaPeriodo] = useState(false)
  const [abierta, setAbierta] = useState<{ conceptoId: string; mes: Mes } | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const cerrarAviso = useCallback(() => setAviso(null), [])
  const cerrarDetalle = useCallback(() => setAbierta(null), [])

  const acciones = useMemo<AccionesFila>(() => {
    const avisar = (texto: string, deshacer: () => void) =>
      setAviso((previo) => ({ id: (previo?.id ?? 0) + 1, texto, deshacer, meses }))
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

  const enDetalle = abierta && conceptos.find((c) => c.id === abierta.conceptoId)

  return (
    <>
      <CabeceraHoja
        almacen={almacen}
        foto={foto}
        balance={balance}
        moneda={moneda}
        alCambiarPeriodo={() => setCambiaPeriodo(true)}
        alImprimir={() => imprimir(id)}
        esperando={guardando}
        conGrafico={conGrafico}
        alAlternarGrafico={() => setConGrafico(!conGrafico)}
      />
      {/* Altura reservada: si el aviso moviera la tabla, el clic que lo provoca fallaría. */}
      <div className="my-2 min-h-10 sm:min-h-5">
        <p role="alert" className="text-egreso line-clamp-2 text-sm sm:line-clamp-1">
          {errorImprimir && `${errorImprimir} `}
          {foto.avisos[0]}
          {foto.avisos.length > 1 && ` (y ${foto.avisos.length - 1} más)`}
        </p>
      </div>
      {conGrafico && (
        <div className="mb-4">
          <SeccionGrafico
            id="grafico"
            columnas={columnasPorMes(balance, meses)}
            por="mes"
            moneda={moneda}
          />
        </div>
      )}
      {mesVisible && <SelectorMes meses={meses} mes={mesVisible} alElegir={setElegido} />}
      <TablaHoja
        almacen={almacen}
        conceptos={conceptos}
        meses={meses}
        mesVisible={mesVisible}
        balance={balance}
        acciones={acciones}
      />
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
      {cambiaPeriodo && (
        <CambiarPeriodo
          almacen={almacen}
          planillaId={id}
          alCerrar={() => setCambiaPeriodo(false)}
        />
      )}
      {aviso?.meses === meses && (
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
