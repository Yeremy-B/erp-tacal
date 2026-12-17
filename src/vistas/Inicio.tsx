import type { PropsVista } from '../App';
import { indicadores, estadoResultados, balanceOchoColumnas } from '../contabilidad/motor';
import { revisarCaso } from '../contabilidad/corrector';
import { EncabezadoVista, Etiqueta, LeyendaEtiquetas } from '../componentes/comunes';
import { pesos, nombrePeriodo } from '../contabilidad/formato';
import { rango } from '../reportes';

function Barras({ datos }: { datos: { nombre: string; valor: number; color: string }[] }) {
  const max = Math.max(1, ...datos.map((d) => Math.abs(d.valor)));
  return (
    <div className="grafico" role="img" aria-label={datos.map((d) => `${d.nombre}: ${pesos(d.valor)}`).join('; ')}>
      {datos.map((d) => (
        <div className="grafico-fila" key={d.nombre}>
          <span className="grafico-nombre">{d.nombre}</span>
          <span className="grafico-pista">
            <span className="grafico-barra" style={{ width: `${Math.max(1, (Math.abs(d.valor) / max) * 100)}%`, background: d.color }} />
          </span>
          <span className="grafico-valor">{pesos(d.valor)}</span>
        </div>
      ))}
    </div>
  );
}

export default function Inicio({ estado, ir }: PropsVista) {
  const i = indicadores(estado);
  const { hasta, desdeAnio } = rango(estado);
  const er = estadoResultados(estado.cuentas, estado.asientos, desdeAnio, hasta);
  const b = balanceOchoColumnas(estado.cuentas, estado.asientos, hasta);
  const caso = revisarCaso(estado);
  const hayDatos = estado.asientos.length > 0;
  const kpi = (nombre: string, valor: string, tipo: 'calculo' | 'nd', nota?: string) => (
    <div className="kpi">
      <div className="nombre">
        {nombre} <Etiqueta tipo={tipo} />
      </div>
      <div className="valor">{valor}</div>
      {nota && <div className="ayuda">{nota}</div>}
    </div>
  );
  const v = (n: number) => (hayDatos ? pesos(n) : 'N/D');
  return (
    <>
      <EncabezadoVista titulo="Resumen gerencial" descripcion={`${estado.empresa.razonSocial} · acumulado a ${nombrePeriodo(estado.config.periodo)}`} />

      <div className="tarjeta">
        <h2 style={{ marginTop: 0 }}>Caso práctico: {caso.correctos} de {caso.total} movimientos correctos</h2>
        <div className="barra" role="progressbar" aria-valuemin={0} aria-valuemax={caso.total} aria-valuenow={caso.correctos} aria-label="Avance del caso">
          <div style={{ width: `${(caso.correctos / caso.total) * 100}%` }} />
        </div>
        <p className="ayuda">Registra los movimientos del caso en el Libro Diario; el ERP te dice cuáles están bien y qué revisar.</p>
        <div className="fila">
          <button className="boton" onClick={() => ir('caso')}>Ir al caso práctico</button>
          <button className="boton secundario" onClick={() => ir('diario')}>Abrir el Libro Diario</button>
        </div>
      </div>

      {!hayDatos && <div className="aviso info">Todavía no hay asientos. Los indicadores muestran N/D (sin datos), que no es lo mismo que $0.</div>}
      {hayDatos && !b.cuadra && <div className="aviso mal">El balance no cuadra. Revisa el Libro Diario.</div>}

      <div className="rejilla">
        {kpi('Ventas netas del año', v(i.ventas), hayDatos ? 'calculo' : 'nd')}
        {kpi(i.resultado >= 0 ? 'Utilidad del ejercicio' : 'Pérdida del ejercicio', v(i.resultado), hayDatos ? 'calculo' : 'nd')}
        {kpi('Margen bruto', i.margenPorcentaje === null ? 'N/D' : `${i.margenPorcentaje.toLocaleString('es-CL')} %`, i.margenPorcentaje === null ? 'nd' : 'calculo', 'Ventas menos costo, sobre ventas')}
        {kpi('Disponible (Caja + Banco)', v(i.disponible), hayDatos ? 'calculo' : 'nd')}
        {kpi('Liquidez corriente', i.liquidez === null ? 'N/D' : i.liquidez.toLocaleString('es-CL'), i.liquidez === null ? 'nd' : 'calculo', 'Activo circulante / pasivo circulante')}
        {kpi('Capital de trabajo', v(i.capitalDeTrabajo), hayDatos ? 'calculo' : 'nd')}
        {kpi('Endeudamiento', i.endeudamiento === null ? 'N/D' : i.endeudamiento.toLocaleString('es-CL'), i.endeudamiento === null ? 'nd' : 'calculo', 'Pasivo total / patrimonio')}
        {kpi('IVA a pagar del mes', v(i.ivaAPagar), hayDatos ? 'calculo' : 'nd')}
        {kpi('Clientes por cobrar', v(i.porCobrar), hayDatos ? 'calculo' : 'nd')}
        {kpi('Proveedores por pagar', v(i.porPagar), hayDatos ? 'calculo' : 'nd')}
      </div>

      {er.hayMovimientos && (
        <div className="tarjeta" style={{ marginTop: '1rem' }}>
          <h2 style={{ marginTop: 0 }}>Cómo se forma el resultado</h2>
          <Barras
            datos={[
              { nombre: 'Ingresos', valor: er.totalIngresos, color: '#002060' },
              { nombre: 'Costo de ventas', valor: er.costoVentas, color: '#E36C0A' },
              { nombre: 'Gastos', valor: er.totalGastos, color: '#a94f05' },
              { nombre: er.resultado >= 0 ? 'Utilidad' : 'Pérdida', valor: er.resultado, color: er.resultado >= 0 ? '#1d6b38' : '#b3261e' },
            ]}
          />
        </div>
      )}

      <h2>Cómo usar este ERP</h2>
      <ol>
        <li>Lee el <strong>Caso práctico</strong> y registra cada movimiento en el <strong>Libro Diario</strong> (partida doble: el Debe y el Haber deben sumar lo mismo).</li>
        <li>Mira cómo se actualizan solos el <strong>Libro Mayor</strong>, el <strong>Balance de 8 columnas</strong>, el <strong>Estado de Resultados</strong> y el <strong>F29</strong>.</li>
        <li>Compara la cuenta Banco con la cartola en <strong>Conciliación bancaria</strong>.</li>
        <li>Descarga tus informes en PDF o Excel. Todo se guarda en este navegador; puedes reiniciar el caso cuando quieras.</li>
      </ol>
      <LeyendaEtiquetas />
    </>
  );
}
