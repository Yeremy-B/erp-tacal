import { useRef, useState } from 'react';
import type { PropsVista } from '../App';
import { MOVIMIENTOS_CASO, PERIODO_CASO } from '../contabilidad/caso';
import { revisarCaso } from '../contabilidad/corrector';
import { estadoCaso, estadoEjemplo, leerEstado } from '../estado';
import { BotonesExportar, EncabezadoVista, Etiqueta } from '../componentes/comunes';
import { fechaChile, numero } from '../contabilidad/formato';
import { reporteCaso, nombreCuenta } from '../reportes';
import { descargar } from '../utilidades';

const TEXTO_ESTADO = { correcto: '✔ Correcto', incorrecto: '✘ Por corregir', pendiente: '○ Sin registrar' };

export default function Caso({ estado, despachar, ir }: PropsVista) {
  const r = revisarCaso(estado);
  const [mensaje, setMensaje] = useState<{ tipo: 'bien' | 'mal'; texto: string } | null>(null);
  const archivo = useRef<HTMLInputElement>(null);
  const mostrar = estado.config.mostrarSoluciones;

  const reiniciar = (ejemplo: boolean) => {
    const texto = ejemplo
      ? '¿Cargar el caso resuelto? Se reemplaza todo lo que registraste en este navegador.'
      : '¿Empezar el caso de nuevo? Se borran tus asientos, documentos y cambios en este navegador.';
    if (!window.confirm(texto)) return;
    const nuevo = ejemplo ? estadoEjemplo(estado.empresa.alumno) : estadoCaso(estado.empresa.alumno);
    despachar({ tipo: 'reemplazar', estado: nuevo });
    setMensaje({ tipo: 'bien', texto: ejemplo ? 'Se cargó el caso resuelto con sus 10 asientos.' : 'El caso quedó en blanco. ¡A registrar!' });
  };

  const guardarTrabajo = () => {
    const nombre = (estado.empresa.alumno || 'alumno').trim().replace(/\s+/g, '-').toLowerCase();
    descargar(new Blob([JSON.stringify(estado, null, 2)], { type: 'application/json' }), `trabajo-erp-${nombre}.json`);
  };

  const abrirTrabajo = async (f: File | undefined) => {
    if (!f) return;
    try {
      const e = leerEstado(JSON.parse(await f.text()));
      if (!e) throw new Error('forma');
      if (!window.confirm(`¿Abrir el trabajo de ${e.empresa.alumno || 'un alumno sin nombre'}? Reemplaza lo que hay en este navegador.`)) return;
      despachar({ tipo: 'reemplazar', estado: e });
      setMensaje({ tipo: 'bien', texto: `Se abrió el trabajo de ${e.empresa.alumno || 'un alumno sin nombre'}.` });
    } catch {
      setMensaje({ tipo: 'mal', texto: 'Ese archivo no es un trabajo de este ERP.' });
    } finally {
      if (archivo.current) archivo.current.value = '';
    }
  };

  return (
    <>
      <EncabezadoVista
        titulo="Caso práctico: noviembre 2026"
        descripcion={`${estado.empresa.razonSocial} (empresa ficticia). Registra los 10 movimientos en el Libro Diario.`}
      >
        <BotonesExportar estado={estado} reportes={() => [reporteCaso(estado)]} nombre="revision-caso-practico" />
      </EncabezadoVista>

      {mensaje && (
        <div className={`aviso ${mensaje.tipo}`} role="status">
          {mensaje.texto}
        </div>
      )}

      <div className="tarjeta">
        <div className="formulario">
          <label className="campo">
            <span>Tu nombre</span>
            <input value={estado.empresa.alumno} placeholder="Nombre y apellido" onChange={(e) => despachar({ tipo: 'empresa', cambios: { alumno: e.target.value } })} />
          </label>
          <div className="campo">
            <span>Avance</span>
            <strong style={{ fontSize: '1.3rem', color: 'var(--azul)' }}>
              {r.correctos} de {r.total} correctos
            </strong>
          </div>
        </div>
        <div className="barra" style={{ margin: '.7rem 0' }} role="progressbar" aria-valuemin={0} aria-valuemax={r.total} aria-valuenow={r.correctos} aria-label="Avance del caso">
          <div style={{ width: `${(r.correctos / r.total) * 100}%` }} />
        </div>
        <div className="fila">
          <button className="boton peligro" onClick={() => reiniciar(false)}>Empezar de nuevo</button>
          <button className="boton secundario" onClick={() => reiniciar(true)}>Ver el caso resuelto</button>
          <button className="boton secundario" onClick={guardarTrabajo}>Descargar mi trabajo</button>
          <label className="boton secundario">
            Abrir un trabajo
            <input ref={archivo} type="file" accept="application/json,.json" hidden onChange={(e) => abrirTrabajo(e.target.files?.[0])} />
          </label>
        </div>
        <p className="ayuda">
          "Descargar mi trabajo" guarda un archivo para entregar al profesor; con "Abrir un trabajo" el profesor lo revisa en su navegador.
        </p>
      </div>

      <h2>Instrucciones</h2>
      <ul>
        <li>Registra cada movimiento en el Libro Diario con la fecha del enunciado. Usa el botón <em>Registrar</em> de cada movimiento: deja la fecha y el N° listos.</li>
        <li>Todos los precios son netos más IVA (19 %), salvo que el enunciado diga otra cosa. La empresa usa inventario permanente.</li>
        <li>La cartola del banco de noviembre ya está cargada en Conciliación bancaria <Etiqueta tipo="dato" />.</li>
        <li>Opcional: anota también las facturas y boletas en Ventas y compras (sin generar asiento) para comparar el registro con la contabilidad en el F29.</li>
      </ul>

      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <h2>Movimientos</h2>
        <label className="fila ayuda">
          <input
            type="checkbox"
            checked={mostrar}
            onChange={(e) => {
              if (e.target.checked && !window.confirm('¿Mostrar las soluciones? Intenta resolver primero.')) return;
              despachar({ tipo: 'config', cambios: { mostrarSoluciones: e.target.checked } });
            }}
          />
          Mostrar soluciones
        </label>
      </div>

      {MOVIMIENTOS_CASO.map((m) => {
        const rev = r.movimientos.find((x) => x.n === m.n)!;
        return (
          <article key={m.n} className={`movimiento ${rev.estado}`} aria-label={`Movimiento ${m.n}`}>
            <div className="titulo">
              <strong>
                {m.n}. {fechaChile(m.fecha)} <Etiqueta tipo="dato" />
              </strong>
              <span className={`estado ${rev.estado}`}>{TEXTO_ESTADO[rev.estado]}</span>
            </div>
            <p>{m.enunciado}</p>
            {rev.asientos.length > 0 && (
              <p className="ayuda">
                {rev.asientos.length === 1 ? 'Asiento' : 'Asientos'} N° {rev.asientos.join(', ')}
                {rev.reconocidoSolo && ' (reconocido aunque no tenía el N° de movimiento)'}
              </p>
            )}
            {rev.observaciones.length > 0 && (
              <div className={`aviso ${rev.estado === 'incorrecto' ? 'mal' : 'ojo'}`}>
                <ul>
                  {rev.observaciones.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
                {rev.estado === 'incorrecto' && <p>Pista: {m.pista}</p>}
              </div>
            )}
            {mostrar && (
              <div className="tabla-contenedor" style={{ margin: '.5rem 0' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Cuenta</th>
                      <th className="monto">Debe</th>
                      <th className="monto">Haber</th>
                    </tr>
                  </thead>
                  <tbody>
                    {m.solucion.map((l, k) => (
                      <tr key={k}>
                        <td>
                          {l.cuenta} {nombreCuenta(estado, l.cuenta)}
                        </td>
                        <td className="monto">{l.debe ? numero(l.debe) : ''}</td>
                        <td className="monto">{l.haber ? numero(l.haber) : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="fila">
              {rev.estado === 'pendiente' ? (
                <button className="boton chico" onClick={() => ir('diario', { movimiento: m.n })}>Registrar</button>
              ) : (
                <button className="boton chico secundario" onClick={() => ir('diario', { editar: estado.asientos.find((a) => a.numero === rev.asientos[0])?.id })}>
                  Ver o corregir mi asiento
                </button>
              )}
            </div>
          </article>
        );
      })}

      <h2>Comprobación final</h2>
      <div className="tabla-contenedor">
        <table>
          <thead>
            <tr>
              <th>Pregunta</th>
              <th className="monto">Esperado</th>
              <th className="monto">Tu resultado</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {r.chequeos.map((c) => (
              <tr key={c.id}>
                <td>{c.texto}</td>
                <td className="monto">{mostrar || c.ok ? c.esperado : 'Oculto'}</td>
                <td className="monto">{c.obtenido}</td>
                <td className={`estado ${c.ok ? 'correcto' : 'pendiente'}`}>{c.ok ? '✔ Cuadra' : '○ Aún no'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r.asientosSinMovimiento.length > 0 && (
        <div className="aviso ojo">
          Los asientos N° {r.asientosSinMovimiento.join(', ')} de {PERIODO_CASO.split('-').reverse().join('-')} no corresponden a ningún movimiento del caso. Si son parte del caso, ábrelos y elige el N° de movimiento.
        </div>
      )}
    </>
  );
}
