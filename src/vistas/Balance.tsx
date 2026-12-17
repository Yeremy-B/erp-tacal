import type { PropsVista } from '../App';
import { balanceOchoColumnas } from '../contabilidad/motor';
import { BotonesExportar, EncabezadoVista, Etiqueta, TablaReporte } from '../componentes/comunes';
import { pesos } from '../contabilidad/formato';
import { rango, reporteBalance } from '../reportes';

export default function Balance({ estado }: PropsVista) {
  const { hasta, texto } = rango(estado);
  const b = balanceOchoColumnas(estado.cuentas, estado.asientos, hasta);
  const reporte = reporteBalance(estado);
  return (
    <>
      <EncabezadoVista titulo="Balance de 8 columnas" descripcion={<>Sumas, saldos, inventario y resultados al cierre de {texto}. <Etiqueta tipo="calculo" /></>}>
        <BotonesExportar estado={estado} reportes={() => [reporte]} nombre={`balance-8-columnas-${estado.config.periodo}`} />
      </EncabezadoVista>
      {b.filas.length > 0 &&
        (b.cuadra ? (
          <div className="aviso bien">
            ✔ Cuadra: Débitos = Créditos, Deudor = Acreedor, Activo = Pasivo y Pérdida = Ganancia. {b.resultado >= 0 ? 'Utilidad' : 'Pérdida'} del ejercicio: <strong>{pesos(Math.abs(b.resultado))}</strong>.
          </div>
        ) : (
          <div className="aviso mal">✘ No cuadra. Revisa en el Libro Diario que cada asiento tenga Debe = Haber.</div>
        ))}
      <TablaReporte
        reporte={reporte}
        vacio="Sin asientos (N/D). Registra movimientos en el Libro Diario."
        filaEspecial={(f) => (f[0] === null ? 'resaltada' : undefined)}
      />
      <h2>Cómo se lee</h2>
      <ul className="ayuda">
        <li><strong>Débitos y Créditos:</strong> suma de lo anotado al Debe y al Haber de cada cuenta.</li>
        <li><strong>Saldos:</strong> la diferencia, deudora o acreedora.</li>
        <li><strong>Inventario (Activo y Pasivo):</strong> saldos de cuentas de activo, pasivo y patrimonio.</li>
        <li><strong>Resultados (Pérdida y Ganancia):</strong> saldos de cuentas de resultado. La diferencia es la utilidad o pérdida, que iguala ambos pares de columnas.</li>
      </ul>
    </>
  );
}
