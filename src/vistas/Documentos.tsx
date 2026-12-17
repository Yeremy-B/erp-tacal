import { useState } from 'react';
import type { PropsVista } from '../App';
import type { Documento } from '../contabilidad/tipos';
import { documentosDelPeriodo, signoDocumento } from '../contabilidad/motor';
import { NOMBRE_MEDIO, NOMBRE_TIPO_DOC, desglosarTotal, ivaDe } from '../contabilidad/documentos';
import { CUENTAS_CLAVE } from '../contabilidad/planCuentas';
import { BotonesExportar, CampoMonto, EncabezadoVista, SelectorCuenta } from '../componentes/comunes';
import { esFechaValida, fechaChile, nombrePeriodo, normalizarRut, numero, nuevoId } from '../contabilidad/formato';
import { reporteLibro } from '../reportes';

interface Formulario {
  id?: string;
  libro: Documento['libro'];
  tipo: Documento['tipo'];
  folio: number;
  fecha: string;
  rut: string;
  razonSocial: string;
  neto: number;
  exento: number;
  totalBoleta: number;
  medio: Documento['medio'];
  cuentaContrapartida: string;
  generarAsiento: boolean;
  asientoId?: string | null;
}

function vacio(libro: Documento['libro'], fecha: string): Formulario {
  return {
    libro,
    tipo: 'factura',
    folio: 0,
    fecha,
    rut: '',
    razonSocial: '',
    neto: 0,
    exento: 0,
    totalBoleta: 0,
    medio: 'credito',
    cuentaContrapartida: libro === 'venta' ? CUENTAS_CLAVE.ventas : CUENTAS_CLAVE.mercaderias,
    generarAsiento: false,
  };
}

export function montosDe(f: Pick<Formulario, 'tipo' | 'neto' | 'exento' | 'totalBoleta'>): { neto: number; exento: number; iva: number; total: number } {
  if (f.tipo === 'boleta') {
    const d = desglosarTotal(f.totalBoleta);
    return { neto: d.neto, exento: 0, iva: d.iva, total: f.totalBoleta };
  }
  if (f.tipo === 'factura_exenta') return { neto: 0, exento: f.exento, iva: 0, total: f.exento };
  const iva = ivaDe(f.neto);
  return { neto: f.neto, exento: f.exento, iva, total: f.neto + f.exento + iva };
}

export default function Documentos({ estado, despachar, ir }: PropsVista) {
  const [f, setF] = useState<Formulario | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const [aviso, setAviso] = useState('');
  const periodo = estado.config.periodo;

  const guardar = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!f) return;
    const errs: string[] = [];
    const rut = normalizarRut(f.rut);
    if (!rut) errs.push('El RUT no es válido (revisa el dígito verificador).');
    if (!f.razonSocial.trim()) errs.push('Falta la razón social.');
    if (!Number.isInteger(f.folio) || f.folio <= 0) errs.push('El folio debe ser un número mayor que 0.');
    if (!esFechaValida(f.fecha)) errs.push('La fecha no es válida.');
    const m = montosDe(f);
    if (m.total <= 0) errs.push('Falta el monto del documento.');
    if (!f.cuentaContrapartida) errs.push('Elige la cuenta de la operación.');
    const repetido = estado.documentos.some((d) => d.id !== f.id && d.libro === f.libro && d.tipo === f.tipo && d.folio === f.folio && d.rut === rut);
    if (repetido) errs.push('Ya existe un documento con ese tipo, folio y RUT.');
    setErrores(errs);
    if (errs.length) return;
    const documento: Documento = {
      id: f.id ?? nuevoId('doc'),
      libro: f.libro,
      tipo: f.tipo,
      folio: f.folio,
      fecha: f.fecha,
      rut: rut!,
      razonSocial: f.razonSocial.trim(),
      ...m,
      medio: f.medio,
      cuentaContrapartida: f.cuentaContrapartida,
      asientoId: f.asientoId ?? null,
    };
    despachar({ tipo: 'guardarDocumento', documento, generarAsiento: f.generarAsiento });
    setAviso(f.generarAsiento ? 'Documento guardado y asiento creado en el Libro Diario.' : 'Documento guardado en el registro.');
    setF(null);
  };

  const editar = (d: Documento) => {
    setErrores([]);
    setAviso('');
    setF({ ...d, totalBoleta: d.tipo === 'boleta' ? d.total : 0, generarAsiento: false });
  };

  const eliminar = (d: Documento) => {
    const extra = d.asientoId ? ' Su asiento en el Libro Diario no se borra; elimínalo allí si corresponde.' : '';
    if (!window.confirm(`¿Eliminar ${NOMBRE_TIPO_DOC[d.tipo].toLowerCase()} N° ${d.folio}?${extra}`)) return;
    despachar({ tipo: 'eliminarDocumento', id: d.id });
  };

  const m = f ? montosDe(f) : null;
  const tiposCuenta = f?.libro === 'venta' ? (['ganancia'] as const) : (['activo', 'perdida'] as const);

  const tabla = (libro: Documento['libro']) => {
    const docs = documentosDelPeriodo(estado.documentos, periodo, libro);
    const tot = (k: 'neto' | 'exento' | 'iva' | 'total') => docs.reduce((t, d) => t + signoDocumento(d) * d[k], 0);
    return (
      <div className="tabla-contenedor">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Tipo</th>
              <th>Folio</th>
              <th>RUT</th>
              <th>{libro === 'venta' ? 'Cliente' : 'Proveedor'}</th>
              <th className="monto">Neto</th>
              <th className="monto">Exento</th>
              <th className="monto">IVA</th>
              <th className="monto">Total</th>
              <th>Asiento</th>
              <th>
                <span className="oculto-visual">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {docs.length === 0 && (
              <tr>
                <td colSpan={11}>Sin documentos en {nombrePeriodo(periodo)} (N/D).</td>
              </tr>
            )}
            {docs.map((d) => {
              const s = signoDocumento(d);
              const asiento = estado.asientos.find((a) => a.id === d.asientoId);
              return (
                <tr key={d.id}>
                  <td>{fechaChile(d.fecha)}</td>
                  <td>{NOMBRE_TIPO_DOC[d.tipo]}</td>
                  <td>{d.folio}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{d.rut}</td>
                  <td>{d.razonSocial}</td>
                  <td className="monto">{numero(s * d.neto)}</td>
                  <td className="monto">{numero(s * d.exento)}</td>
                  <td className="monto">{numero(s * d.iva)}</td>
                  <td className="monto">{numero(s * d.total)}</td>
                  <td>{asiento ? <button className="boton chico secundario" onClick={() => ir('diario', { editar: asiento.id })}>N° {asiento.numero}</button> : '—'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="boton chico secundario" onClick={() => editar(d)}>Editar</button>{' '}
                    <button className="boton chico peligro" onClick={() => eliminar(d)}>Eliminar</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          {docs.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={5}>Totales</td>
                <td className="monto">{numero(tot('neto'))}</td>
                <td className="monto">{numero(tot('exento'))}</td>
                <td className="monto">{numero(tot('iva'))}</td>
                <td className="monto">{numero(tot('total'))}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    );
  };

  return (
    <>
      <EncabezadoVista titulo="Control de ventas y compras" descripcion={`Facturas, boletas y notas de crédito de ${nombrePeriodo(periodo)}. El IVA (19 %) se calcula solo.`}>
        <div className="fila">
          <button className="boton" onClick={() => { setErrores([]); setAviso(''); setF(vacio('venta', `${periodo}-01`)); }}>+ Venta</button>
          <button className="boton" onClick={() => { setErrores([]); setAviso(''); setF(vacio('compra', `${periodo}-01`)); }}>+ Compra</button>
          <BotonesExportar estado={estado} reportes={() => [reporteLibro(estado, 'venta'), reporteLibro(estado, 'compra')]} nombre={`registro-compras-ventas-${periodo}`} />
        </div>
      </EncabezadoVista>
      {aviso && <div className="aviso bien" role="status">{aviso}</div>}

      {f && m && (
        <form className="tarjeta" onSubmit={guardar} aria-label="Documento">
          <h2 style={{ marginTop: 0 }}>{f.id ? 'Editar' : 'Nuevo'} documento de {f.libro === 'venta' ? 'venta' : 'compra'}</h2>
          <div className="formulario">
            <label className="campo">
              <span>Tipo</span>
              <select value={f.tipo} onChange={(e) => {
                const tipo = e.target.value as Documento['tipo'];
                setF({ ...f, tipo, rut: tipo === 'boleta' && !f.rut ? '66.666.666-6' : f.rut, razonSocial: tipo === 'boleta' && !f.razonSocial ? 'Ventas con boleta' : f.razonSocial });
              }}>
                {(Object.keys(NOMBRE_TIPO_DOC) as Documento['tipo'][])
                  .filter((t) => f.libro === 'venta' || t !== 'boleta')
                  .map((t) => (
                    <option key={t} value={t}>{NOMBRE_TIPO_DOC[t]}</option>
                  ))}
              </select>
            </label>
            <label className="campo">
              <span>Folio</span>
              <input type="number" min={1} step={1} value={f.folio || ''} onChange={(e) => setF({ ...f, folio: Math.round(Number(e.target.value)) || 0 })} />
            </label>
            <label className="campo">
              <span>Fecha</span>
              <input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} />
            </label>
            <label className="campo">
              <span>RUT</span>
              <input value={f.rut} placeholder="12.345.678-9" onChange={(e) => setF({ ...f, rut: e.target.value })} />
            </label>
            <label className="campo ancho">
              <span>{f.libro === 'venta' ? 'Cliente' : 'Proveedor'} (razón social)</span>
              <input value={f.razonSocial} onChange={(e) => setF({ ...f, razonSocial: e.target.value })} />
            </label>
            {f.tipo === 'boleta' ? (
              <label className="campo">
                <span>Total con IVA incluido</span>
                <CampoMonto valor={f.totalBoleta} etiqueta="Total con IVA incluido" onCambio={(n) => setF({ ...f, totalBoleta: n })} />
              </label>
            ) : f.tipo === 'factura_exenta' ? (
              <label className="campo">
                <span>Monto exento</span>
                <CampoMonto valor={f.exento} etiqueta="Monto exento" onCambio={(n) => setF({ ...f, exento: n })} />
              </label>
            ) : (
              <>
                <label className="campo">
                  <span>Neto</span>
                  <CampoMonto valor={f.neto} etiqueta="Neto" onCambio={(n) => setF({ ...f, neto: n })} />
                </label>
                <label className="campo">
                  <span>Exento (si hay)</span>
                  <CampoMonto valor={f.exento} etiqueta="Exento" onCambio={(n) => setF({ ...f, exento: n })} />
                </label>
              </>
            )}
            <div className="campo">
              <span>IVA 19 % (cálculo)</span>
              <strong style={{ padding: '.45rem 0' }}>{numero(m.iva)}</strong>
            </div>
            <div className="campo">
              <span>Total</span>
              <strong style={{ padding: '.45rem 0' }}>{numero(m.total)}</strong>
            </div>
            <label className="campo">
              <span>Forma de pago</span>
              <select value={f.medio} onChange={(e) => setF({ ...f, medio: e.target.value as Documento['medio'] })}>
                {(Object.keys(NOMBRE_MEDIO) as Documento['medio'][]).map((x) => (
                  <option key={x} value={x}>{NOMBRE_MEDIO[x]}</option>
                ))}
              </select>
            </label>
            <label className="campo">
              <span>{f.libro === 'venta' ? 'Cuenta de ingreso' : 'Cuenta del gasto o activo'}</span>
              <SelectorCuenta cuentas={estado.cuentas} valor={f.cuentaContrapartida} soloTipos={[...tiposCuenta]} etiqueta="Cuenta de la operación" onCambio={(c) => setF({ ...f, cuentaContrapartida: c })} />
            </label>
            {!f.asientoId && (
              <label className="fila ancho">
                <input type="checkbox" checked={f.generarAsiento} onChange={(e) => setF({ ...f, generarAsiento: e.target.checked })} />
                Crear también el asiento en el Libro Diario (sin el costo de venta; en el caso práctico es mejor hacer el asiento tú)
              </label>
            )}
          </div>
          {errores.length > 0 && (
            <div className="aviso mal" role="alert">
              No se guardó:
              <ul>{errores.map((e) => <li key={e}>{e}</li>)}</ul>
            </div>
          )}
          <div className="fila" style={{ justifyContent: 'flex-end', marginTop: '.6rem' }}>
            <button type="button" className="boton secundario" onClick={() => setF(null)}>Cancelar</button>
            <button type="submit" className="boton">Guardar documento</button>
          </div>
        </form>
      )}

      <h2>Registro de Ventas</h2>
      {tabla('venta')}
      <h2>Registro de Compras</h2>
      {tabla('compra')}
      <p className="ayuda">Las notas de crédito restan. El F29 compara este registro con las cuentas de IVA del Libro Diario.</p>
    </>
  );
}
