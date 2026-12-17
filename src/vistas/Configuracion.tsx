import { useState } from 'react';
import type { PropsVista } from '../App';
import type { Cuenta } from '../contabilidad/tipos';
import { NOMBRE_TIPO, CUENTAS_CLAVE } from '../contabilidad/planCuentas';
import { BotonesExportar, EncabezadoVista } from '../componentes/comunes';
import { normalizarRut } from '../contabilidad/formato';
import { reportePlan } from '../reportes';

const vacia = (): Cuenta => ({ codigo: '', nombre: '', tipo: 'activo', plazo: 'corto' });

export default function Configuracion({ estado, despachar }: PropsVista) {
  const [cuenta, setCuenta] = useState<Cuenta | null>(null);
  const [anterior, setAnterior] = useState<string | undefined>();
  const [error, setError] = useState('');
  const usadas = new Set(estado.asientos.flatMap((a) => a.lineas.map((l) => l.cuenta)));
  const claves = new Set<string>(Object.values(CUENTAS_CLAVE));
  const rutOk = normalizarRut(estado.empresa.rut) !== null;

  const guardar = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!cuenta) return;
    const codigo = cuenta.codigo.trim();
    if (!/^\d+(\.\d+)*$/.test(codigo)) return setError('El código usa números separados por puntos, por ejemplo 5.2.08.');
    if (!cuenta.nombre.trim()) return setError('Falta el nombre de la cuenta.');
    if (codigo !== anterior && estado.cuentas.some((c) => c.codigo === codigo)) return setError('Ya existe una cuenta con ese código.');
    if (anterior && codigo !== anterior && usadas.has(anterior)) return setError('No puedes cambiar el código de una cuenta que ya tiene movimientos.');
    const tieneplazo = cuenta.tipo === 'activo' || cuenta.tipo === 'pasivo';
    despachar({ tipo: 'guardarCuenta', cuenta: { ...cuenta, codigo, nombre: cuenta.nombre.trim(), plazo: tieneplazo ? cuenta.plazo ?? 'corto' : undefined }, codigoAnterior: anterior });
    setCuenta(null);
    setError('');
  };

  return (
    <>
      <EncabezadoVista titulo="Plan de cuentas y empresa" descripcion="Datos de la empresa ficticia, cuentas y período de trabajo.">
        <BotonesExportar estado={estado} reportes={() => [reportePlan(estado)]} nombre="plan-de-cuentas" />
      </EncabezadoVista>

      <div className="tarjeta">
        <h2 style={{ marginTop: 0 }}>Empresa</h2>
        <div className="formulario">
          <label className="campo ancho"><span>Razón social</span><input value={estado.empresa.razonSocial} onChange={(e) => despachar({ tipo: 'empresa', cambios: { razonSocial: e.target.value } })} /></label>
          <label className="campo"><span>RUT</span><input value={estado.empresa.rut} onChange={(e) => despachar({ tipo: 'empresa', cambios: { rut: e.target.value } })} /></label>
          <label className="campo"><span>Giro</span><input value={estado.empresa.giro} onChange={(e) => despachar({ tipo: 'empresa', cambios: { giro: e.target.value } })} /></label>
          <label className="campo"><span>Alumno</span><input value={estado.empresa.alumno} onChange={(e) => despachar({ tipo: 'empresa', cambios: { alumno: e.target.value } })} /></label>
          <label className="campo"><span>Período de trabajo</span><input type="month" value={estado.config.periodo} onChange={(e) => e.target.value && despachar({ tipo: 'config', cambios: { periodo: e.target.value } })} /></label>
        </div>
        {!rutOk && <p className="ayuda" style={{ color: 'var(--naranja-oscuro)' }}>Ojo: el dígito verificador de este RUT no calza con el cálculo del módulo 11. Como es una empresa ficticia, se deja tal como viene en el enunciado.</p>}
      </div>

      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <h2>Plan de cuentas</h2>
        <button className="boton" onClick={() => { setCuenta(vacia()); setAnterior(undefined); setError(''); }}>+ Nueva cuenta</button>
      </div>

      {cuenta && (
        <form className="tarjeta" onSubmit={guardar} aria-label="Cuenta">
          <div className="formulario">
            <label className="campo"><span>Código</span><input value={cuenta.codigo} onChange={(e) => setCuenta({ ...cuenta, codigo: e.target.value })} placeholder="5.2.08" /></label>
            <label className="campo ancho"><span>Nombre</span><input value={cuenta.nombre} onChange={(e) => setCuenta({ ...cuenta, nombre: e.target.value })} /></label>
            <label className="campo">
              <span>Tipo</span>
              <select value={cuenta.tipo} onChange={(e) => setCuenta({ ...cuenta, tipo: e.target.value as Cuenta['tipo'] })}>
                {(Object.keys(NOMBRE_TIPO) as Cuenta['tipo'][]).map((t) => <option key={t} value={t}>{NOMBRE_TIPO[t]}</option>)}
              </select>
            </label>
            {(cuenta.tipo === 'activo' || cuenta.tipo === 'pasivo') && (
              <label className="campo">
                <span>Plazo</span>
                <select value={cuenta.plazo ?? 'corto'} onChange={(e) => setCuenta({ ...cuenta, plazo: e.target.value as 'corto' | 'largo' })}>
                  <option value="corto">Circulante (corto plazo)</option>
                  <option value="largo">Largo plazo / fijo</option>
                </select>
              </label>
            )}
          </div>
          {error && <div className="aviso mal" role="alert">{error}</div>}
          <div className="fila" style={{ justifyContent: 'flex-end', marginTop: '.6rem' }}>
            <button type="button" className="boton secundario" onClick={() => setCuenta(null)}>Cancelar</button>
            <button type="submit" className="boton">Guardar cuenta</button>
          </div>
        </form>
      )}

      <div className="tabla-contenedor">
        <table>
          <thead><tr><th>Código</th><th>Cuenta</th><th>Tipo</th><th>Plazo</th><th><span className="oculto-visual">Acciones</span></th></tr></thead>
          <tbody>
            {estado.cuentas.map((c) => (
              <tr key={c.codigo}>
                <td>{c.codigo}</td>
                <td>{c.nombre}</td>
                <td>{NOMBRE_TIPO[c.tipo]}</td>
                <td>{c.plazo === 'corto' ? 'Circulante' : c.plazo === 'largo' ? 'Largo plazo / fijo' : ''}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="boton chico secundario" onClick={() => { setCuenta({ ...c }); setAnterior(c.codigo); setError(''); }}>Editar</button>{' '}
                  <button
                    className="boton chico peligro"
                    disabled={usadas.has(c.codigo) || claves.has(c.codigo)}
                    title={usadas.has(c.codigo) ? 'Tiene movimientos' : claves.has(c.codigo) ? 'El ERP la usa para el F29 y la tesorería' : undefined}
                    onClick={() => window.confirm(`¿Eliminar la cuenta ${c.codigo} ${c.nombre}?`) && despachar({ tipo: 'eliminarCuenta', codigo: c.codigo })}
                  >
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="ayuda">Las cuentas con movimientos y las que el ERP usa para el IVA, la caja y el banco no se pueden eliminar.</p>
    </>
  );
}
