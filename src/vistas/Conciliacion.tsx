import { useState } from 'react';
import type { PropsVista } from '../App';
import { conciliar } from '../contabilidad/conciliacion';
import { cartolaCaso } from '../contabilidad/caso';
import { BotonesExportar, CampoMonto, EncabezadoVista, Etiqueta, TablaReporte } from '../componentes/comunes';
import { esFechaValida, fechaChile, numero, nuevoId, pesos } from '../contabilidad/formato';
import { rango, reporteConciliacion } from '../reportes';

export default function Conciliacion({ estado, despachar, ir }: PropsVista) {
  const { hasta, texto } = rango(estado);
  const c = conciliar(estado.asientos, estado.cartola, estado.config.saldoInicialCartola, hasta);
  const [nueva, setNueva] = useState({ fecha: `${estado.config.periodo}-01`, descripcion: '', cargo: 0, abono: 0 });
  const [error, setError] = useState('');
  const emparejadas = new Set(c.parejas.map((p) => p.cartola.id));

  const agregar = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!esFechaValida(nueva.fecha) || !nueva.descripcion.trim() || (nueva.cargo > 0) === (nueva.abono > 0)) {
      setError('Indica fecha, descripción y un monto en Cargo o en Abono (solo uno).');
      return;
    }
    setError('');
    despachar({ tipo: 'guardarCartola', linea: { id: nuevoId('cart'), ...nueva, descripcion: nueva.descripcion.trim() } });
    setNueva({ ...nueva, descripcion: '', cargo: 0, abono: 0 });
  };

  const cartola = [...estado.cartola].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));

  return (
    <>
      <EncabezadoVista titulo="Conciliación bancaria" descripcion={`Compara la cuenta Banco del Libro Mayor con la cartola del banco, al cierre de ${texto}.`}>
        <BotonesExportar estado={estado} reportes={() => [reporteConciliacion(estado)]} nombre={`conciliacion-bancaria-${estado.config.periodo}`} />
      </EncabezadoVista>

      {!c.hayCartola ? (
        <div className="aviso info">No hay cartola cargada para este período (N/D).</div>
      ) : c.cuadra ? (
        <div className="aviso bien">✔ La conciliación cuadra: {pesos(c.saldoAjustadoCartola)} en ambos lados.</div>
      ) : (
        <div className="aviso mal">✘ No cuadra: hay una diferencia de {pesos(c.saldoAjustadoCartola - c.saldoAjustadoLibro)}.</div>
      )}
      {(c.cargosNoContabilizados.length > 0 || c.abonosNoContabilizados.length > 0) && (
        <div className="aviso ojo">
          El banco tiene movimientos que no están en tus libros. Si corresponden, regístralos en el{' '}
          <button className="boton chico secundario" onClick={() => ir('diario')}>Libro Diario</button>.
        </div>
      )}

      <TablaReporte reporte={reporteConciliacion(estado)} filaEspecial={(f) => (String(f[0]).startsWith('Saldo') ? 'resaltada' : undefined)} />

      <h2>Cartola del banco <Etiqueta tipo="dato" /></h2>
      <div className="tabla-contenedor">
        <table>
          <thead>
            <tr><th>Fecha</th><th>Descripción</th><th className="monto">Cargo</th><th className="monto">Abono</th><th>En libros</th><th><span className="oculto-visual">Acciones</span></th></tr>
          </thead>
          <tbody>
            {cartola.length === 0 && <tr><td colSpan={6}>Sin líneas.</td></tr>}
            {cartola.map((l) => (
              <tr key={l.id}>
                <td>{fechaChile(l.fecha)}</td>
                <td>{l.descripcion}</td>
                <td className="monto">{l.cargo ? numero(l.cargo) : ''}</td>
                <td className="monto">{l.abono ? numero(l.abono) : ''}</td>
                <td className={`estado ${emparejadas.has(l.id) ? 'correcto' : 'pendiente'}`}>{l.fecha > hasta ? 'Otro período' : emparejadas.has(l.id) ? '✔ Coincide' : '○ No está'}</td>
                <td>
                  <button className="boton chico peligro" onClick={() => window.confirm('¿Quitar esta línea de la cartola?') && despachar({ tipo: 'eliminarCartola', id: l.id })}>Quitar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form className="tarjeta" style={{ marginTop: '1rem' }} onSubmit={agregar} aria-label="Agregar línea a la cartola">
        <h3 style={{ marginTop: 0 }}>Agregar línea a la cartola</h3>
        <div className="formulario">
          <label className="campo"><span>Fecha</span><input type="date" value={nueva.fecha} onChange={(e) => setNueva({ ...nueva, fecha: e.target.value })} /></label>
          <label className="campo ancho"><span>Descripción</span><input value={nueva.descripcion} onChange={(e) => setNueva({ ...nueva, descripcion: e.target.value })} /></label>
          <label className="campo"><span>Cargo (sale)</span><CampoMonto valor={nueva.cargo} etiqueta="Cargo" onCambio={(n) => setNueva({ ...nueva, cargo: n })} /></label>
          <label className="campo"><span>Abono (entra)</span><CampoMonto valor={nueva.abono} etiqueta="Abono" onCambio={(n) => setNueva({ ...nueva, abono: n })} /></label>
          <label className="campo">
            <span>Saldo inicial de la cartola</span>
            <CampoMonto valor={estado.config.saldoInicialCartola} etiqueta="Saldo inicial de la cartola" onCambio={(n) => despachar({ tipo: 'config', cambios: { saldoInicialCartola: n } })} />
          </label>
        </div>
        {error && <div className="aviso mal" role="alert">{error}</div>}
        <div className="fila" style={{ justifyContent: 'space-between', marginTop: '.6rem' }}>
          <button type="button" className="boton secundario" onClick={() => window.confirm('¿Volver a la cartola original del caso?') && despachar({ tipo: 'reemplazar', estado: { ...estado, cartola: cartolaCaso(), config: { ...estado.config, saldoInicialCartola: 0 } } })}>
            Restaurar cartola del caso
          </button>
          <button className="boton" type="submit">Agregar</button>
        </div>
      </form>
    </>
  );
}
