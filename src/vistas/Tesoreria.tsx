import { useState } from 'react';
import type { PropsVista } from '../App';
import { libroMayor, validarAsiento } from '../contabilidad/motor';
import { CUENTAS_CLAVE } from '../contabilidad/planCuentas';
import { BotonesExportar, CampoMonto, EncabezadoVista, Etiqueta, SelectorCuenta, TablaReporte } from '../componentes/comunes';
import { pesos } from '../contabilidad/formato';
import { rango, reporteTesoreria } from '../reportes';

export default function Tesoreria({ estado, despachar }: PropsVista) {
  const { hasta, texto } = rango(estado);
  const saldo = (c: string) => libroMayor(estado.asientos, c, hasta).at(-1)?.saldo;
  const caja = saldo(CUENTAS_CLAVE.caja);
  const banco = saldo(CUENTAS_CLAVE.banco);
  const [f, setF] = useState({ fecha: `${estado.config.periodo}-01`, sentido: 'egreso' as 'ingreso' | 'egreso', cuenta: CUENTAS_CLAVE.banco as string, monto: 0, contrapartida: '', glosa: '' });
  const [errores, setErrores] = useState<string[]>([]);
  const [aviso, setAviso] = useState('');

  const guardar = (ev: React.FormEvent) => {
    ev.preventDefault();
    const lineas =
      f.sentido === 'ingreso'
        ? [{ cuenta: f.cuenta, debe: f.monto, haber: 0 }, { cuenta: f.contrapartida, debe: 0, haber: f.monto }]
        : [{ cuenta: f.contrapartida, debe: f.monto, haber: 0 }, { cuenta: f.cuenta, debe: 0, haber: f.monto }];
    const errs = validarAsiento({ fecha: f.fecha, glosa: f.glosa, lineas }, estado.cuentas);
    if (f.contrapartida === f.cuenta) errs.push('La contrapartida debe ser otra cuenta.');
    setErrores(errs);
    if (errs.length) return;
    despachar({ tipo: 'guardarAsiento', asiento: { fecha: f.fecha, glosa: f.glosa.trim(), movimientoCaso: null, origen: 'tesoreria', lineas } });
    setAviso(`${f.sentido === 'ingreso' ? 'Ingreso' : 'Gasto'} de ${pesos(f.monto)} registrado como asiento en el Libro Diario.`);
    setF({ ...f, monto: 0, glosa: '', contrapartida: '' });
  };

  return (
    <>
      <EncabezadoVista titulo="Tesorería: ingresos y gastos" descripcion={`Movimientos de Caja y Banco hasta el fin de ${texto}.`}>
        <BotonesExportar estado={estado} reportes={() => [reporteTesoreria(estado)]} nombre={`tesoreria-${estado.config.periodo}`} />
      </EncabezadoVista>
      <div className="rejilla">
        <div className="kpi"><div className="nombre">Saldo Caja <Etiqueta tipo={caja === undefined ? 'nd' : 'calculo'} /></div><div className="valor">{caja === undefined ? 'N/D' : pesos(caja)}</div></div>
        <div className="kpi"><div className="nombre">Saldo Banco <Etiqueta tipo={banco === undefined ? 'nd' : 'calculo'} /></div><div className="valor">{banco === undefined ? 'N/D' : pesos(banco)}</div></div>
        <div className="kpi"><div className="nombre">Total disponible <Etiqueta tipo={caja === undefined && banco === undefined ? 'nd' : 'calculo'} /></div><div className="valor">{caja === undefined && banco === undefined ? 'N/D' : pesos((caja ?? 0) + (banco ?? 0))}</div></div>
      </div>

      <form className="tarjeta" style={{ marginTop: '1rem' }} onSubmit={guardar} aria-label="Nuevo ingreso o gasto">
        <h2 style={{ marginTop: 0 }}>Nuevo ingreso o gasto</h2>
        <p className="ayuda">Se guarda como un asiento en el Libro Diario, con su contrapartida.</p>
        <div className="formulario">
          <label className="campo"><span>Fecha</span><input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
          <label className="campo">
            <span>Tipo</span>
            <select value={f.sentido} onChange={(e) => setF({ ...f, sentido: e.target.value as 'ingreso' | 'egreso' })}>
              <option value="ingreso">Ingreso (entra plata)</option>
              <option value="egreso">Gasto o pago (sale plata)</option>
            </select>
          </label>
          <label className="campo">
            <span>Desde / hacia</span>
            <select value={f.cuenta} onChange={(e) => setF({ ...f, cuenta: e.target.value })}>
              <option value={CUENTAS_CLAVE.caja}>Caja</option>
              <option value={CUENTAS_CLAVE.banco}>Banco</option>
            </select>
          </label>
          <label className="campo"><span>Monto</span><CampoMonto valor={f.monto} etiqueta="Monto" onCambio={(n) => setF({ ...f, monto: n })} /></label>
          <label className="campo">
            <span>Contrapartida</span>
            <SelectorCuenta cuentas={estado.cuentas} valor={f.contrapartida} etiqueta="Contrapartida" onCambio={(c) => setF({ ...f, contrapartida: c })} />
          </label>
          <label className="campo ancho"><span>Glosa</span><input value={f.glosa} onChange={(e) => setF({ ...f, glosa: e.target.value })} placeholder="Ej.: pago de flete" /></label>
        </div>
        {errores.length > 0 && <div className="aviso mal" role="alert">No se guardó:<ul>{errores.map((e) => <li key={e}>{e}</li>)}</ul></div>}
        {aviso && <div className="aviso bien" role="status">{aviso}</div>}
        <div className="fila" style={{ justifyContent: 'flex-end' }}><button className="boton" type="submit">Registrar</button></div>
      </form>

      <TablaReporte reporte={reporteTesoreria(estado)} vacio="Sin movimientos de Caja ni Banco (N/D)." />
    </>
  );
}
