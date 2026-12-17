import { useEffect, useMemo, useRef, useState } from 'react';
import type { PedidoDiario, PropsVista } from '../App';
import type { Asiento, LineaAsiento } from '../contabilidad/tipos';
import { MOVIMIENTOS_CASO } from '../contabilidad/caso';
import { asientosHasta, totalesAsiento, validarAsiento } from '../contabilidad/motor';
import { BotonesExportar, CampoMonto, EncabezadoVista, SelectorCuenta } from '../componentes/comunes';
import { fechaChile, numero } from '../contabilidad/formato';
import { nombreCuenta, reporteDiario } from '../reportes';

interface Borrador {
  id?: string;
  fecha: string;
  glosa: string;
  movimientoCaso: number | null;
  origen: Asiento['origen'];
  lineas: LineaAsiento[];
}

const lineaVacia = (): LineaAsiento => ({ cuenta: '', debe: 0, haber: 0 });

function borradorNuevo(fecha: string, movimiento?: number): Borrador {
  const m = MOVIMIENTOS_CASO.find((x) => x.n === movimiento);
  return { fecha: m?.fecha ?? fecha, glosa: m?.glosa ?? '', movimientoCaso: m?.n ?? null, origen: 'manual', lineas: [lineaVacia(), lineaVacia()] };
}

function borradorDe(a: Asiento): Borrador {
  return { id: a.id, fecha: a.fecha, glosa: a.glosa, movimientoCaso: a.movimientoCaso ?? null, origen: a.origen, lineas: a.lineas.map((l) => ({ ...l })) };
}

export default function Diario({ estado, despachar, pedido }: PropsVista & { pedido: PedidoDiario | null }) {
  const fechaPorDefecto = `${estado.config.periodo}-01`;
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const [aviso, setAviso] = useState('');
  const [filtro, setFiltro] = useState('');
  const formulario = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (pedido?.editar) {
      const a = estado.asientos.find((x) => x.id === pedido.editar);
      if (a) setBorrador(borradorDe(a));
    } else if (pedido?.movimiento) setBorrador(borradorNuevo(fechaPorDefecto, pedido.movimiento));
    // Solo al llegar con un pedido nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedido]);

  useEffect(() => {
    if (borrador) formulario.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [borrador?.id, borrador === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const movimiento = MOVIMIENTOS_CASO.find((m) => m.n === borrador?.movimientoCaso);
  const t = borrador ? totalesAsiento(borrador.lineas) : null;

  const cambiarLinea = (i: number, cambios: Partial<LineaAsiento>) =>
    setBorrador((b) => (b ? { ...b, lineas: b.lineas.map((l, k) => (k === i ? { ...l, ...cambios } : l)) } : b));

  const guardar = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!borrador) return;
    const lineas = borrador.lineas.filter((l) => l.cuenta || l.debe || l.haber).map((l) => ({ ...l, detalle: l.detalle?.trim() || undefined }));
    const errs = validarAsiento({ ...borrador, lineas }, estado.cuentas);
    setErrores(errs);
    if (errs.length) return;
    despachar({ tipo: 'guardarAsiento', asiento: { ...borrador, glosa: borrador.glosa.trim(), lineas } });
    setAviso(borrador.id ? 'Asiento actualizado. Todo el ERP se recalculó.' : 'Asiento guardado. Todo el ERP se recalculó.');
    setBorrador(null);
  };

  const eliminar = (a: Asiento) => {
    if (!window.confirm(`¿Eliminar el asiento N° ${a.numero} (${a.glosa})?`)) return;
    despachar({ tipo: 'eliminarAsiento', id: a.id });
    setAviso(`Asiento N° ${a.numero} eliminado.`);
    if (borrador?.id === a.id) setBorrador(null);
  };

  const lista = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    return asientosHasta(estado.asientos).filter(
      (a) =>
        !q ||
        a.glosa.toLowerCase().includes(q) ||
        String(a.numero) === q ||
        a.lineas.some((l) => l.cuenta.includes(q) || nombreCuenta(estado, l.cuenta).toLowerCase().includes(q)),
    );
  }, [estado, filtro]);

  return (
    <>
      <EncabezadoVista titulo="Libro Diario" descripcion="Cada asiento debe cuadrar: la suma del Debe igual a la suma del Haber.">
        <div className="fila">
          <button
            className="boton"
            onClick={() => {
              setErrores([]);
              setAviso('');
              setBorrador(borradorNuevo(fechaPorDefecto));
            }}
          >
            + Nuevo asiento
          </button>
          <BotonesExportar estado={estado} reportes={() => [reporteDiario(estado)]} nombre={`libro-diario-${estado.config.periodo}`} />
        </div>
      </EncabezadoVista>

      {aviso && (
        <div className="aviso bien" role="status">
          {aviso}
        </div>
      )}

      {borrador && t && (
        <form ref={formulario} className="tarjeta" onSubmit={guardar} aria-label={borrador.id ? 'Editar asiento' : 'Nuevo asiento'}>
          <h2 style={{ marginTop: 0 }}>{borrador.id ? 'Editar asiento' : 'Nuevo asiento'}</h2>
          <div className="formulario">
            <label className="campo">
              <span>Fecha</span>
              <input type="date" value={borrador.fecha} onChange={(e) => setBorrador({ ...borrador, fecha: e.target.value })} required />
            </label>
            <label className="campo">
              <span>Movimiento del caso</span>
              <select
                value={borrador.movimientoCaso ?? ''}
                onChange={(e) => setBorrador({ ...borrador, movimientoCaso: e.target.value ? Number(e.target.value) : null })}
              >
                <option value="">Ninguno (asiento libre)</option>
                {MOVIMIENTOS_CASO.map((m) => (
                  <option key={m.n} value={m.n}>
                    {m.n}. {m.glosa}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo ancho">
              <span>Glosa</span>
              <input value={borrador.glosa} onChange={(e) => setBorrador({ ...borrador, glosa: e.target.value })} placeholder="Qué operación registras" />
            </label>
          </div>
          {movimiento && <div className="aviso info">Enunciado: {movimiento.enunciado}</div>}

          <div style={{ overflowX: 'auto' }}>
            <table className="lineas">
              <thead>
                <tr>
                  <th style={{ background: 'transparent', color: 'var(--azul)', minWidth: 220 }}>Cuenta</th>
                  <th style={{ background: 'transparent', color: 'var(--azul)', minWidth: 110 }} className="monto">Debe</th>
                  <th style={{ background: 'transparent', color: 'var(--azul)', minWidth: 110 }} className="monto">Haber</th>
                  <th style={{ background: 'transparent' }}>
                    <span className="oculto-visual">Quitar</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {borrador.lineas.map((l, i) => (
                  <tr key={i}>
                    <td>
                      <SelectorCuenta cuentas={estado.cuentas} valor={l.cuenta} onCambio={(c) => cambiarLinea(i, { cuenta: c })} etiqueta={`Cuenta de la línea ${i + 1}`} />
                    </td>
                    <td>
                      <CampoMonto valor={l.debe} etiqueta={`Debe de la línea ${i + 1}`} onCambio={(n) => cambiarLinea(i, { debe: n, haber: n ? 0 : l.haber })} />
                    </td>
                    <td>
                      <CampoMonto valor={l.haber} etiqueta={`Haber de la línea ${i + 1}`} onCambio={(n) => cambiarLinea(i, { haber: n, debe: n ? 0 : l.debe })} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="boton chico peligro"
                        aria-label={`Quitar la línea ${i + 1}`}
                        disabled={borrador.lineas.length <= 2}
                        onClick={() => setBorrador({ ...borrador, lineas: borrador.lineas.filter((_, k) => k !== i) })}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
                <tr>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--azul)' }}>Totales</td>
                  <td className="monto" style={{ fontWeight: 700 }}>{numero(t.debe)}</td>
                  <td className="monto" style={{ fontWeight: 700 }}>{numero(t.haber)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          <p className={`estado ${t.diferencia === 0 && t.debe > 0 ? 'correcto' : 'incorrecto'}`} aria-live="polite">
            {t.debe === 0 && t.haber === 0 ? 'Ingresa los montos.' : t.diferencia === 0 ? '✔ Cuadra: Debe = Haber' : `Diferencia: ${numero(Math.abs(t.diferencia))} (${t.diferencia > 0 ? 'falta Haber' : 'falta Debe'})`}
          </p>
          {errores.length > 0 && (
            <div className="aviso mal" role="alert">
              No se guardó:
              <ul>
                {errores.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="fila">
            <button type="button" className="boton secundario" onClick={() => setBorrador({ ...borrador, lineas: [...borrador.lineas, lineaVacia()] })}>
              + Agregar línea
            </button>
            <span style={{ flex: 1 }} />
            <button type="button" className="boton secundario" onClick={() => { setBorrador(null); setErrores([]); }}>
              Cancelar
            </button>
            <button type="submit" className="boton">
              Guardar asiento
            </button>
          </div>
        </form>
      )}

      <div className="fila" style={{ margin: '1rem 0 .5rem' }}>
        <label className="campo" style={{ flex: 1, maxWidth: 380 }}>
          <span>Buscar</span>
          <input type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Glosa, N° de asiento o cuenta" />
        </label>
        <span className="ayuda">{lista.length} asientos</span>
      </div>

      {lista.length === 0 && <div className="aviso info">{estado.asientos.length ? 'Ningún asiento coincide con la búsqueda.' : 'Aún no hay asientos. Usa "+ Nuevo asiento" o el botón Registrar del caso práctico.'}</div>}

      {lista.map((a) => {
        const tot = totalesAsiento(a.lineas);
        return (
          <div key={a.id} className="tarjeta" style={{ padding: '.7rem' }}>
            <div className="fila" style={{ justifyContent: 'space-between' }}>
              <strong style={{ color: 'var(--azul)' }}>
                N° {a.numero} · {fechaChile(a.fecha)} · {a.glosa}
              </strong>
              <span className="fila">
                {a.movimientoCaso ? <span className="etiqueta dato">Caso: mov. {a.movimientoCaso}</span> : null}
                {a.origen === 'documento' && <span className="etiqueta calculo">Desde un documento</span>}
                {a.origen === 'tesoreria' && <span className="etiqueta calculo">Desde tesorería</span>}
                <button className="boton chico secundario" onClick={() => { setErrores([]); setAviso(''); setBorrador(borradorDe(a)); }}>
                  Editar
                </button>
                <button className="boton chico peligro" onClick={() => eliminar(a)}>
                  Eliminar
                </button>
              </span>
            </div>
            <div className="tabla-contenedor" style={{ marginTop: '.5rem', maxHeight: 'none' }}>
              <table className="tabla-asiento">
                <thead>
                  <tr>
                    <th>Cuenta</th>
                    <th className="monto">Debe</th>
                    <th className="monto">Haber</th>
                  </tr>
                </thead>
                <tbody>
                  {a.lineas.map((l, i) => (
                    <tr key={i}>
                      <td style={{ paddingLeft: l.haber ? '2rem' : undefined }}>
                        {l.cuenta} {nombreCuenta(estado, l.cuenta)}
                      </td>
                      <td className="monto">{l.debe ? numero(l.debe) : ''}</td>
                      <td className="monto">{l.haber ? numero(l.haber) : ''}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Totales</td>
                    <td className="monto">{numero(tot.debe)}</td>
                    <td className="monto">{numero(tot.haber)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        );
      })}
    </>
  );
}
