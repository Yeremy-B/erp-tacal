// Arma cada reporte del ERP a partir del estado. Lo mismo se muestra en pantalla y se exporta.
import type { EstadoErp } from './contabilidad/tipos';
import type { Celda, Reporte } from './exportar';
import { balanceOchoColumnas, calcularF29, documentosDelPeriodo, estadoResultados, libroMayor, movimientosTesoreria, signoDocumento, asientosHasta } from './contabilidad/motor';
import { conciliar } from './contabilidad/conciliacion';
import { revisarCaso } from './contabilidad/corrector';
import { NOMBRE_TIPO, CUENTAS_CLAVE } from './contabilidad/planCuentas';
import { NOMBRE_TIPO_DOC } from './contabilidad/documentos';
import { fechaChile, finDePeriodo, nombrePeriodo, pesos } from './contabilidad/formato';

const M = 'monto' as const;
const T = 'texto' as const;

export function rango(e: EstadoErp) {
  const hasta = finDePeriodo(e.config.periodo);
  return { hasta, desdeAnio: `${e.config.periodo.slice(0, 4)}-01-01`, desdeMes: `${e.config.periodo}-01`, texto: nombrePeriodo(e.config.periodo) };
}

export function nombreCuenta(e: EstadoErp, codigo: string): string {
  return e.cuentas.find((c) => c.codigo === codigo)?.nombre ?? `(cuenta ${codigo} no existe)`;
}

export function reporteDiario(e: EstadoErp): Reporte {
  const { hasta, texto } = rango(e);
  const filas: Celda[][] = [];
  let debe = 0;
  let haber = 0;
  for (const a of asientosHasta(e.asientos, hasta)) {
    a.lineas.forEach((l, i) => {
      filas.push([i === 0 ? a.numero : null, i === 0 ? fechaChile(a.fecha) : null, i === 0 ? a.glosa : l.detalle || null, l.cuenta, nombreCuenta(e, l.cuenta), l.debe || null, l.haber || null]);
      debe += l.debe;
      haber += l.haber;
    });
  }
  return {
    titulo: 'Libro Diario',
    nombreHoja: 'Libro Diario',
    subtitulo: `Asientos hasta el fin de ${texto}`,
    columnas: [
      { titulo: 'N°', tipo: T, ancho: 6 },
      { titulo: 'Fecha', tipo: T, ancho: 12 },
      { titulo: 'Glosa', tipo: T, ancho: 40 },
      { titulo: 'Código', tipo: T, ancho: 9 },
      { titulo: 'Cuenta', tipo: T, ancho: 26 },
      { titulo: 'Debe', tipo: M },
      { titulo: 'Haber', tipo: M },
    ],
    filas,
    totales: [null, null, null, null, 'Totales', debe, haber],
    notas: [debe === haber ? 'Partida doble: el Debe y el Haber suman lo mismo.' : `Atención: el Debe y el Haber no cuadran (diferencia ${pesos(debe - haber)}).`],
  };
}

export function reporteMayor(e: EstadoErp, soloCuenta?: string): Reporte {
  const { hasta, texto } = rango(e);
  const filas: Celda[][] = [];
  for (const c of e.cuentas) {
    if (soloCuenta && c.codigo !== soloCuenta) continue;
    const movs = libroMayor(e.asientos, c.codigo, hasta);
    if (!movs.length) continue;
    filas.push([`${c.codigo} ${c.nombre}`, null, null, null, null, null]);
    for (const m of movs) filas.push([fechaChile(m.fecha), m.numero, m.glosa, m.debe || null, m.haber || null, m.saldo]);
  }
  return {
    titulo: soloCuenta ? `Libro Mayor: ${soloCuenta} ${nombreCuenta(e, soloCuenta)}` : 'Libro Mayor',
    nombreHoja: 'Libro Mayor',
    subtitulo: `Movimientos hasta el fin de ${texto}`,
    columnas: [
      { titulo: 'Fecha', tipo: T, ancho: 14 },
      { titulo: 'Asiento', tipo: T, ancho: 8 },
      { titulo: 'Glosa', tipo: T, ancho: 42 },
      { titulo: 'Debe', tipo: M },
      { titulo: 'Haber', tipo: M },
      { titulo: 'Saldo', tipo: M },
    ],
    filas,
    notas: ['Saldo positivo = deudor; saldo negativo = acreedor.'],
  };
}

export function reporteBalance(e: EstadoErp): Reporte {
  const { hasta, texto } = rango(e);
  const b = balanceOchoColumnas(e.cuentas, e.asientos, hasta);
  const filas: Celda[][] = b.filas.map((f) => [f.codigo, f.nombre, f.debitos, f.creditos, f.deudor, f.acreedor, f.activo, f.pasivo, f.perdida, f.ganancia]);
  filas.push([null, 'Sumas', b.sumas.debitos, b.sumas.creditos, b.sumas.deudor, b.sumas.acreedor, b.sumas.activo, b.sumas.pasivo, b.sumas.perdida, b.sumas.ganancia]);
  if (b.resultado !== 0) {
    const utilidad = b.resultado > 0;
    filas.push([null, utilidad ? 'Utilidad del ejercicio' : 'Pérdida del ejercicio', null, null, null, null, utilidad ? null : -b.resultado, utilidad ? b.resultado : null, utilidad ? b.resultado : null, utilidad ? null : -b.resultado]);
  }
  return {
    titulo: 'Balance de 8 columnas',
    nombreHoja: 'Balance 8 columnas',
    subtitulo: `Al ${fechaChile(hasta)} (${texto})`,
    columnas: [
      { titulo: 'Código', tipo: T, ancho: 9 },
      { titulo: 'Cuenta', tipo: T, ancho: 28 },
      { titulo: 'Débitos', tipo: M },
      { titulo: 'Créditos', tipo: M },
      { titulo: 'Saldo deudor', tipo: M },
      { titulo: 'Saldo acreedor', tipo: M },
      { titulo: 'Activo', tipo: M },
      { titulo: 'Pasivo', tipo: M },
      { titulo: 'Pérdida', tipo: M },
      { titulo: 'Ganancia', tipo: M },
    ],
    filas,
    totales: [null, 'Totales', b.sumas.debitos, b.sumas.creditos, b.sumas.deudor, b.sumas.acreedor, b.totales.activo, b.totales.pasivo, b.totales.perdida, b.totales.ganancia],
    notas: [b.filas.length === 0 ? 'Sin asientos registrados (N/D).' : b.cuadra ? 'El balance cuadra en sus cuatro pares de columnas.' : 'El balance no cuadra: revisa los asientos.'],
  };
}

export function reporteResultados(e: EstadoErp): Reporte {
  const { hasta, desdeAnio, texto } = rango(e);
  const r = estadoResultados(e.cuentas, e.asientos, desdeAnio, hasta);
  const filas: Celda[][] = [];
  for (const l of r.ingresos) filas.push([l.codigo, l.nombre, l.monto]);
  filas.push([null, 'Total ingresos', r.totalIngresos]);
  filas.push([CUENTAS_CLAVE.costoVentas, 'Costo de ventas', -r.costoVentas]);
  filas.push([null, 'Margen bruto', r.margenBruto]);
  for (const l of r.gastos) filas.push([l.codigo, l.nombre, -l.monto]);
  filas.push([null, 'Total gastos de administración y ventas', -r.totalGastos]);
  return {
    titulo: 'Estado de Resultados',
    nombreHoja: 'Estado de Resultados',
    subtitulo: `Del ${fechaChile(desdeAnio)} al ${fechaChile(hasta)} (${texto})`,
    columnas: [
      { titulo: 'Código', tipo: T, ancho: 10 },
      { titulo: 'Concepto', tipo: T, ancho: 40 },
      { titulo: 'Monto', tipo: M, ancho: 18 },
    ],
    filas,
    totales: [null, r.resultado >= 0 ? 'Utilidad del ejercicio' : 'Pérdida del ejercicio', r.resultado],
    notas: [
      r.hayMovimientos ? `Margen bruto sobre ventas: ${r.margenPorcentaje === null ? 'N/D (sin ventas)' : `${r.margenPorcentaje.toLocaleString('es-CL')} %`}.` : 'Sin cuentas de resultado con movimientos (N/D).',
      'Los gastos y el costo se muestran con signo negativo.',
    ],
  };
}

export function reporteLibro(e: EstadoErp, libro: 'venta' | 'compra'): Reporte {
  const docs = documentosDelPeriodo(e.documentos, e.config.periodo, libro);
  const filas: Celda[][] = docs.map((d) => {
    const s = signoDocumento(d);
    return [fechaChile(d.fecha), NOMBRE_TIPO_DOC[d.tipo], d.folio, d.rut, d.razonSocial, s * d.neto, s * d.exento, s * d.iva, s * d.total];
  });
  const suma = (k: 'neto' | 'exento' | 'iva' | 'total') => docs.reduce((t, d) => t + signoDocumento(d) * d[k], 0);
  return {
    titulo: libro === 'venta' ? 'Registro de Ventas' : 'Registro de Compras',
    nombreHoja: libro === 'venta' ? 'Registro Ventas' : 'Registro Compras',
    subtitulo: `Período ${nombrePeriodo(e.config.periodo)}`,
    columnas: [
      { titulo: 'Fecha', tipo: T, ancho: 12 },
      { titulo: 'Tipo', tipo: T, ancho: 15 },
      { titulo: 'Folio', tipo: T, ancho: 9 },
      { titulo: 'RUT', tipo: T, ancho: 14 },
      { titulo: libro === 'venta' ? 'Cliente' : 'Proveedor', tipo: T, ancho: 30 },
      { titulo: 'Neto', tipo: M },
      { titulo: 'Exento', tipo: M },
      { titulo: 'IVA', tipo: M },
      { titulo: 'Total', tipo: M },
    ],
    filas,
    totales: [null, null, null, null, 'Totales', suma('neto'), suma('exento'), suma('iva'), suma('total')],
    notas: [docs.length ? 'Las notas de crédito restan (signo negativo).' : 'Sin documentos en el período (N/D).'],
  };
}

export function reporteF29(e: EstadoErp): Reporte {
  const f = calcularF29(e);
  const nd = (n: number) => (f.hayMovimientos ? n : 'N/D');
  return {
    titulo: 'Determinación del Formulario 29 (IVA 19 %)',
    nombreHoja: 'F29',
    subtitulo: `Período ${nombrePeriodo(f.periodo)} · simulación educativa, no se envía al SII`,
    columnas: [
      { titulo: 'Concepto', tipo: T, ancho: 46 },
      { titulo: 'Monto', tipo: M, ancho: 18 },
      { titulo: 'Origen del dato', tipo: T, ancho: 34 },
    ],
    filas: [
      ['IVA Débito Fiscal (ventas)', nd(f.debitoContable), 'Cálculo: cuenta IVA Débito Fiscal del mes'],
      ['IVA Crédito Fiscal (compras)', nd(f.creditoContable), 'Cálculo: cuenta IVA Crédito Fiscal del mes'],
      ['IVA determinado (débito − crédito)', nd(f.ivaDeterminado), 'Cálculo'],
      ['Remanente de crédito para el mes siguiente', nd(f.remanente), 'Cálculo (si el crédito supera al débito)'],
      ['Ventas netas del mes', nd(f.ventasNetas), 'Cálculo: cuenta Ventas del mes'],
      [`PPM (${f.ppmTasa.toLocaleString('es-CL')} % de las ventas netas)`, nd(f.ppm), 'Supuesto pedagógico: tasa editable'],
      ['IVA débito según registro de ventas', f.hayRegistro ? f.debitoRegistro : 'N/D', 'Dato de los documentos registrados'],
      ['IVA crédito según registro de compras', f.hayRegistro ? f.creditoRegistro : 'N/D', 'Dato de los documentos registrados'],
    ],
    totales: ['Total a pagar (IVA + PPM)', nd(f.totalAPagar), null],
    notas: [
      !f.hayRegistro
        ? 'No hay documentos registrados en Ventas y compras: no se puede comparar con la contabilidad (N/D).'
        : f.cuadraConRegistro
          ? 'El registro de compras y ventas cuadra con la contabilidad.'
          : 'El registro de compras y ventas no coincide con la contabilidad: revisa documentos y asientos.',
    ],
  };
}

export function reporteTesoreria(e: EstadoErp): Reporte {
  const { hasta, texto } = rango(e);
  const movs = movimientosTesoreria(e.asientos, hasta);
  const saldos = { [CUENTAS_CLAVE.caja]: 0, [CUENTAS_CLAVE.banco]: 0 } as Record<string, number>;
  const filas: Celda[][] = movs.map((m) => {
    saldos[m.cuenta] += m.ingreso - m.egreso;
    return [fechaChile(m.fecha), m.numero, nombreCuenta(e, m.cuenta), m.glosa, m.ingreso || null, m.egreso || null, saldos[m.cuenta]];
  });
  const ing = movs.reduce((t, m) => t + m.ingreso, 0);
  const egr = movs.reduce((t, m) => t + m.egreso, 0);
  return {
    titulo: 'Tesorería: ingresos y gastos de caja y banco',
    nombreHoja: 'Tesoreria',
    subtitulo: `Hasta el fin de ${texto}`,
    columnas: [
      { titulo: 'Fecha', tipo: T, ancho: 12 },
      { titulo: 'Asiento', tipo: T, ancho: 8 },
      { titulo: 'Cuenta', tipo: T, ancho: 10 },
      { titulo: 'Glosa', tipo: T, ancho: 40 },
      { titulo: 'Ingreso', tipo: M },
      { titulo: 'Egreso', tipo: M },
      { titulo: 'Saldo de la cuenta', tipo: M },
    ],
    filas,
    totales: [null, null, null, 'Totales', ing, egr, ing - egr],
    notas: [
      `Cuadratura: saldo Caja ${pesos(saldos[CUENTAS_CLAVE.caja])} + saldo Banco ${pesos(saldos[CUENTAS_CLAVE.banco])} = ${pesos(ing - egr)} disponible.`,
    ],
  };
}

export function reporteConciliacion(e: EstadoErp): Reporte {
  const { hasta, texto } = rango(e);
  const c = conciliar(e.asientos, e.cartola, e.config.saldoInicialCartola, hasta);
  const filas: Celda[][] = [
    ['Saldo según cartola del banco', c.saldoCartola, null],
    ...c.depositosEnTransito.map((m): Celda[] => [`(+) Depósito en tránsito: ${m.glosa} (${fechaChile(m.fecha)})`, m.debe, 'En libros, aún no en el banco']),
    ...c.chequesNoCobrados.map((m): Celda[] => [`(−) Cheque girado no cobrado: ${m.glosa} (${fechaChile(m.fecha)})`, -m.haber, 'En libros, aún no en el banco']),
    ['Saldo de la cartola conciliado', c.saldoAjustadoCartola, null],
    ['Saldo según Libro Mayor (cuenta Banco)', c.saldoLibro, null],
    ...c.abonosNoContabilizados.map((l): Celda[] => [`(+) Abono no contabilizado: ${l.descripcion} (${fechaChile(l.fecha)})`, l.abono, 'En el banco, falta el asiento']),
    ...c.cargosNoContabilizados.map((l): Celda[] => [`(−) Cargo no contabilizado: ${l.descripcion} (${fechaChile(l.fecha)})`, -l.cargo, 'En el banco, falta el asiento']),
    ['Saldo del libro conciliado', c.saldoAjustadoLibro, null],
  ];
  return {
    titulo: 'Conciliación bancaria',
    nombreHoja: 'Conciliacion',
    subtitulo: `Al ${fechaChile(hasta)} (${texto})`,
    columnas: [
      { titulo: 'Concepto', tipo: T, ancho: 60 },
      { titulo: 'Monto', tipo: M, ancho: 16 },
      { titulo: 'Observación', tipo: T, ancho: 32 },
    ],
    filas,
    totales: ['Diferencia (debe ser 0)', c.saldoAjustadoCartola - c.saldoAjustadoLibro, c.cuadra ? 'Cuadra' : 'No cuadra'],
    notas: [`${c.parejas.length} movimientos del libro coinciden con la cartola (mismo monto y sentido).`],
  };
}

export function reportePlan(e: EstadoErp): Reporte {
  return {
    titulo: 'Plan de cuentas',
    nombreHoja: 'Plan de cuentas',
    columnas: [
      { titulo: 'Código', tipo: T, ancho: 10 },
      { titulo: 'Cuenta', tipo: T, ancho: 34 },
      { titulo: 'Tipo', tipo: T, ancho: 20 },
      { titulo: 'Plazo', tipo: T, ancho: 12 },
    ],
    filas: e.cuentas.map((c) => [c.codigo, c.nombre, NOMBRE_TIPO[c.tipo], c.plazo === 'corto' ? 'Circulante' : c.plazo === 'largo' ? 'Largo plazo / fijo' : null]),
  };
}

export function reporteCaso(e: EstadoErp): Reporte {
  const r = revisarCaso(e);
  const nombreEstado = { correcto: 'Correcto', incorrecto: 'Por corregir', pendiente: 'Sin registrar' };
  return {
    titulo: 'Revisión del caso práctico',
    nombreHoja: 'Revision del caso',
    subtitulo: `Resultado: ${r.correctos} de ${r.total} movimientos correctos`,
    columnas: [
      { titulo: 'Movimiento', tipo: T, ancho: 11 },
      { titulo: 'Estado', tipo: T, ancho: 14 },
      { titulo: 'Asientos', tipo: T, ancho: 10 },
      { titulo: 'Observaciones', tipo: T, ancho: 70 },
    ],
    filas: [
      ...r.movimientos.map((m): Celda[] => [m.n, nombreEstado[m.estado], m.asientos.join(', ') || null, m.observaciones.join(' ') || null]),
      ...r.chequeos.map((c): Celda[] => [null, c.ok ? 'Correcto' : 'Por corregir', null, `${c.texto}: esperado ${c.esperado}, obtenido ${c.obtenido}.`]),
    ],
  };
}

export function paqueteCompleto(e: EstadoErp): Reporte[] {
  return [reporteCaso(e), reporteDiario(e), reporteMayor(e), reporteBalance(e), reporteResultados(e), reporteLibro(e, 'venta'), reporteLibro(e, 'compra'), reporteF29(e), reporteTesoreria(e), reporteConciliacion(e), reportePlan(e)];
}
