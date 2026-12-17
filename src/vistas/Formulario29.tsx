import type { PropsVista } from '../App';
import { calcularF29 } from '../contabilidad/motor';
import { BotonesExportar, EncabezadoVista, Etiqueta, LeyendaEtiquetas } from '../componentes/comunes';
import { nombrePeriodo, numero, pesos } from '../contabilidad/formato';
import { reporteF29 } from '../reportes';

export default function Formulario29({ estado, despachar }: PropsVista) {
  const f = calcularF29(estado);
  const v = (n: number) => (f.hayMovimientos ? numero(n) : 'N/D');
  const fila = (concepto: string, monto: string, tipo: 'dato' | 'calculo' | 'supuesto' | 'nd', fuerte = false) => (
    <tr className={fuerte ? 'resaltada' : undefined}>
      <td>{concepto}</td>
      <td className="monto">{monto}</td>
      <td><Etiqueta tipo={monto === 'N/D' ? 'nd' : tipo} /></td>
    </tr>
  );
  return (
    <>
      <EncabezadoVista titulo="Formulario 29: IVA 19 %" descripcion={`Determinación del IVA de ${nombrePeriodo(f.periodo)}. Simulación educativa: no se envía al SII.`}>
        <BotonesExportar estado={estado} reportes={() => [reporteF29(estado)]} nombre={`f29-${f.periodo}`} />
      </EncabezadoVista>

      {!f.hayMovimientos && <div className="aviso info">No hay asientos en {nombrePeriodo(f.periodo)} (N/D). Cambia el período arriba o registra movimientos.</div>}

      <div className="tabla-contenedor">
        <table>
          <thead>
            <tr><th>Concepto</th><th className="monto">Monto</th><th>Origen</th></tr>
          </thead>
          <tbody>
            {fila('IVA Débito Fiscal (ventas del mes)', v(f.debitoContable), 'calculo')}
            {fila('(−) IVA Crédito Fiscal (compras del mes)', v(f.creditoContable), 'calculo')}
            {fila('IVA determinado', v(f.ivaDeterminado), 'calculo', true)}
            {f.remanente > 0 && fila('Remanente de crédito para el mes siguiente', v(f.remanente), 'calculo')}
            {fila('Ventas netas del mes', v(f.ventasNetas), 'calculo')}
            {fila(`PPM (${f.ppmTasa.toLocaleString('es-CL')} % de las ventas netas)`, v(f.ppm), 'supuesto')}
          </tbody>
          <tfoot>
            <tr><td>Total a pagar (IVA + PPM)</td><td className="monto">{v(f.totalAPagar)}</td><td /></tr>
          </tfoot>
        </table>
      </div>

      <div className="tarjeta" style={{ marginTop: '1rem' }}>
        <label className="campo" style={{ maxWidth: 260 }}>
          <span>Tasa de PPM (%) <Etiqueta tipo="supuesto" /></span>
          <input
            type="number"
            min={0}
            max={10}
            step={0.125}
            value={estado.config.ppmTasa}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n) && n >= 0 && n <= 10) despachar({ tipo: 'config', cambios: { ppmTasa: n } });
            }}
          />
        </label>
        <p className="ayuda">La tasa real de PPM depende de cada empresa. Aquí es un supuesto para practicar el cálculo.</p>
      </div>

      <h2>Cuadratura con el registro de compras y ventas</h2>
      {!f.hayRegistro ? (
        <div className="aviso info">No hay documentos registrados en Ventas y compras para este mes (N/D), así que no hay con qué comparar.</div>
      ) : f.cuadraConRegistro ? (
        <div className="aviso bien">✔ El IVA del registro (débito {pesos(f.debitoRegistro)}, crédito {pesos(f.creditoRegistro)}) coincide con la contabilidad.</div>
      ) : (
        <div className="aviso mal">
          ✘ No coincide. Registro: débito {pesos(f.debitoRegistro)} y crédito {pesos(f.creditoRegistro)}. Contabilidad: débito {pesos(f.debitoContable)} y crédito {pesos(f.creditoContable)}. Revisa documentos y asientos.
        </div>
      )}
      <LeyendaEtiquetas />
    </>
  );
}
