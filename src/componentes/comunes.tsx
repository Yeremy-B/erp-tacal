import { useState, type ReactNode } from 'react';
import type { Cuenta, EstadoErp } from '../contabilidad/tipos';
import type { Celda, Reporte } from '../exportar';
import { numero } from '../contabilidad/formato';
import { NOMBRE_TIPO } from '../contabilidad/planCuentas';

export type TipoEtiqueta = 'dato' | 'calculo' | 'supuesto' | 'nd';
const TEXTO_ETIQUETA: Record<TipoEtiqueta, string> = { dato: 'Dato', calculo: 'Cálculo', supuesto: 'Supuesto', nd: 'N/D' };
const AYUDA_ETIQUETA: Record<TipoEtiqueta, string> = {
  dato: 'Hecho del enunciado o un registro ingresado',
  calculo: 'Calculado por el ERP a partir del Libro Diario',
  supuesto: 'Supuesto pedagógico que puedes cambiar',
  nd: 'No hay datos: no es lo mismo que $0',
};

export function Etiqueta({ tipo }: { tipo: TipoEtiqueta }) {
  return (
    <span className={`etiqueta ${tipo}`} title={AYUDA_ETIQUETA[tipo]}>
      {TEXTO_ETIQUETA[tipo]}
    </span>
  );
}

export function LeyendaEtiquetas() {
  return (
    <p className="ayuda fila" style={{ gap: '.8rem' }}>
      {(Object.keys(TEXTO_ETIQUETA) as TipoEtiqueta[]).map((t) => (
        <span key={t}>
          <Etiqueta tipo={t} /> {AYUDA_ETIQUETA[t]}
        </span>
      ))}
    </p>
  );
}

function textoCelda(c: Celda, monto: boolean): string {
  if (c === null || c === undefined) return '';
  if (typeof c === 'number' && monto) return numero(c);
  return String(c);
}

/** Muestra un reporte como tabla desplazable con encabezado fijo. */
export function TablaReporte({ reporte, filaEspecial, vacio }: { reporte: Reporte; filaEspecial?: (fila: Celda[], i: number) => string | undefined; vacio?: string }) {
  return (
    <div className="tabla-contenedor" tabIndex={0} role="region" aria-label={reporte.titulo}>
      <table>
        <thead>
          <tr>
            {reporte.columnas.map((c) => (
              <th key={c.titulo} className={c.tipo === 'monto' ? 'monto' : undefined} scope="col">
                {c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {reporte.filas.length === 0 && (
            <tr>
              <td colSpan={reporte.columnas.length}>{vacio ?? 'Sin datos todavía (N/D).'}</td>
            </tr>
          )}
          {reporte.filas.map((f, i) => (
            <tr key={i} className={filaEspecial?.(f, i)}>
              {f.map((c, k) => {
                const monto = reporte.columnas[k]?.tipo === 'monto';
                return (
                  <td key={k} className={monto ? `monto${typeof c === 'number' && c < 0 ? ' negativo' : ''}` : undefined}>
                    {textoCelda(c, monto)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        {reporte.totales && reporte.filas.length > 0 && (
          <tfoot>
            <tr>
              {reporte.totales.map((c, k) => (
                <td key={k} className={reporte.columnas[k]?.tipo === 'monto' ? 'monto' : undefined}>
                  {textoCelda(c, reporte.columnas[k]?.tipo === 'monto')}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

/** Botones para descargar uno o varios reportes en PDF y Excel. */
export function BotonesExportar({ estado, reportes, nombre }: { estado: EstadoErp; reportes: () => Reporte[]; nombre: string }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const correr = async (f: () => void | Promise<void>) => {
    setOcupado(true);
    setError('');
    try {
      await f();
    } catch (e) {
      setError('No se pudo generar el archivo. Intenta de nuevo.');
      console.error(e);
    } finally {
      setOcupado(false);
    }
  };
  return (
    <div className="fila">
      <button className="boton secundario" disabled={ocupado} onClick={() => correr(async () => (await import('../exportar')).exportarPdf(reportes(), estado.empresa, nombre))}>
        ⬇ PDF
      </button>
      <button className="boton secundario" disabled={ocupado} onClick={() => correr(async () => (await import('../exportar')).exportarExcel(reportes(), estado.empresa, nombre))}>
        ⬇ Excel
      </button>
      {error && <span role="alert" className="estado incorrecto">{error}</span>}
    </div>
  );
}

export function EncabezadoVista({ titulo, descripcion, children }: { titulo: string; descripcion?: ReactNode; children?: ReactNode }) {
  return (
    <div className="encabezado-vista">
      <div>
        <h1>{titulo}</h1>
        {descripcion && <p>{descripcion}</p>}
      </div>
      {children}
    </div>
  );
}

/** Lista desplegable de cuentas agrupadas por tipo. */
export function SelectorCuenta({ cuentas, valor, onCambio, etiqueta, soloTipos }: { cuentas: Cuenta[]; valor: string; onCambio: (codigo: string) => void; etiqueta: string; soloTipos?: Cuenta['tipo'][] }) {
  const tipos = (Object.keys(NOMBRE_TIPO) as Cuenta['tipo'][]).filter((t) => !soloTipos || soloTipos.includes(t));
  return (
    <select aria-label={etiqueta} value={valor} onChange={(e) => onCambio(e.target.value)}>
      <option value="">Elige una cuenta…</option>
      {tipos.map((t) => (
        <optgroup key={t} label={NOMBRE_TIPO[t]}>
          {cuentas
            .filter((c) => c.tipo === t)
            .map((c) => (
              <option key={c.codigo} value={c.codigo}>
                {c.codigo} {c.nombre}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}

/** Campo de monto en pesos enteros. Vacío equivale a 0. */
export function CampoMonto({ valor, onCambio, etiqueta, deshabilitado }: { valor: number; onCambio: (n: number) => void; etiqueta: string; deshabilitado?: boolean }) {
  return (
    <input
      className="monto"
      type="number"
      inputMode="numeric"
      min={0}
      step={1}
      aria-label={etiqueta}
      disabled={deshabilitado}
      value={valor === 0 ? '' : valor}
      placeholder="0"
      onChange={(e) => {
        const n = e.target.value === '' ? 0 : Math.round(Number(e.target.value));
        onCambio(Number.isFinite(n) && n >= 0 ? n : 0);
      }}
    />
  );
}
