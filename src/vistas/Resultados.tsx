import type { PropsVista } from '../App';
import { estadoResultados } from '../contabilidad/motor';
import { BotonesExportar, EncabezadoVista, Etiqueta, TablaReporte } from '../componentes/comunes';
import { pesos } from '../contabilidad/formato';
import { rango, reporteResultados } from '../reportes';

export default function Resultados({ estado }: PropsVista) {
  const { hasta, desdeAnio, texto } = rango(estado);
  const r = estadoResultados(estado.cuentas, estado.asientos, desdeAnio, hasta);
  const reporte = reporteResultados(estado);
  return (
    <>
      <EncabezadoVista titulo="Estado de Resultados" descripcion={<>Acumulado del año hasta {texto}. <Etiqueta tipo="calculo" /></>}>
        <BotonesExportar estado={estado} reportes={() => [reporte]} nombre={`estado-de-resultados-${estado.config.periodo}`} />
      </EncabezadoVista>
      {r.hayMovimientos ? (
        <div className={`aviso ${r.resultado >= 0 ? 'bien' : 'mal'}`}>
          {r.resultado >= 0 ? 'Utilidad' : 'Pérdida'} del ejercicio: <strong>{pesos(Math.abs(r.resultado))}</strong>
          {r.margenPorcentaje !== null && <> · Margen bruto {r.margenPorcentaje.toLocaleString('es-CL')} %</>}
        </div>
      ) : (
        <div className="aviso info">Sin cuentas de resultado con movimientos (N/D).</div>
      )}
      {r.hayMovimientos && (
        <TablaReporte
          reporte={reporte}
          filaEspecial={(f) => (f[0] === null ? 'resaltada' : undefined)}
        />
      )}
    </>
  );
}
