import { useState } from 'react';
import type { PropsVista } from '../App';
import { libroMayor, sumasPorCuenta, asientosHasta } from '../contabilidad/motor';
import { BotonesExportar, EncabezadoVista, TablaReporte } from '../componentes/comunes';
import { numero } from '../contabilidad/formato';
import { rango, reporteMayor } from '../reportes';

export default function Mayor({ estado }: PropsVista) {
  const { hasta, texto } = rango(estado);
  const [cuenta, setCuenta] = useState('');
  const sumas = sumasPorCuenta(asientosHasta(estado.asientos, hasta));
  const conMovimiento = estado.cuentas.filter((c) => sumas.has(c.codigo));
  const elegida = cuenta && conMovimiento.some((c) => c.codigo === cuenta) ? cuenta : '';

  return (
    <>
      <EncabezadoVista titulo="Libro Mayor y cuentas T" descripcion={`Movimientos de cada cuenta hasta el fin de ${texto}.`}>
        <BotonesExportar estado={estado} reportes={() => [reporteMayor(estado, elegida || undefined)]} nombre={`libro-mayor-${estado.config.periodo}`} />
      </EncabezadoVista>
      <label className="campo" style={{ maxWidth: 380, marginBottom: '1rem' }}>
        <span>Cuenta</span>
        <select value={elegida} onChange={(e) => setCuenta(e.target.value)}>
          <option value="">Todas (ver cuentas T)</option>
          {conMovimiento.map((c) => (
            <option key={c.codigo} value={c.codigo}>
              {c.codigo} {c.nombre}
            </option>
          ))}
        </select>
      </label>

      {conMovimiento.length === 0 && <div className="aviso info">Sin movimientos todavía (N/D). Registra asientos en el Libro Diario.</div>}

      {!elegida && conMovimiento.length > 0 && (
        <div className="cuentas-t">
          {conMovimiento.map((c) => {
            const movs = libroMayor(estado.asientos, c.codigo, hasta);
            const s = sumas.get(c.codigo)!;
            const saldo = s.debe - s.haber;
            return (
              <section key={c.codigo} className="cuenta-t" aria-label={`Cuenta T ${c.nombre}`}>
                <h3>
                  <button className="boton chico secundario" onClick={() => setCuenta(c.codigo)} style={{ width: '100%', justifyContent: 'center' }}>
                    {c.codigo} {c.nombre}
                  </button>
                </h3>
                <div className="t">
                  <div>
                    {movs.filter((m) => m.debe).map((m, i) => (
                      <div key={i}>
                        <span>({m.numero})</span>
                        <span>{numero(m.debe)}</span>
                      </div>
                    ))}
                  </div>
                  <div>
                    {movs.filter((m) => m.haber).map((m, i) => (
                      <div key={i}>
                        <span>({m.numero})</span>
                        <span>{numero(m.haber)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="pie">
                  <span>{numero(s.debe)}</span>
                  <span>{numero(s.haber)}</span>
                </div>
                <div className="pie" style={{ borderTop: 0, color: 'var(--azul)' }}>
                  <span>Saldo {saldo > 0 ? 'deudor' : saldo < 0 ? 'acreedor' : ''}</span>
                  <span>{numero(Math.abs(saldo))}</span>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {elegida && (
        <TablaReporte reporte={reporteMayor(estado, elegida)} filaEspecial={(f) => (f[1] === null && f[2] === null ? 'subtitulo' : undefined)} />
      )}
    </>
  );
}
