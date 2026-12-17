// Motor contable: valida asientos y calcula libros y estados.
// Todo se recalcula a partir del Libro Diario (única fuente de verdad).
import type { Asiento, Cuenta, Documento, EstadoErp, LineaAsiento, TipoCuenta } from './tipos';
import { CUENTAS_CLAVE } from './planCuentas';
import { esFechaValida, finDePeriodo } from './formato';

// ---------- Validación de partida doble ----------

export interface AsientoBorrador {
  fecha: string;
  glosa: string;
  lineas: LineaAsiento[];
}

export function totalesAsiento(lineas: LineaAsiento[]): { debe: number; haber: number; diferencia: number } {
  const debe = lineas.reduce((s, l) => s + (l.debe || 0), 0);
  const haber = lineas.reduce((s, l) => s + (l.haber || 0), 0);
  return { debe, haber, diferencia: debe - haber };
}

/** Devuelve la lista de errores; vacía si el asiento se puede guardar. */
export function validarAsiento(a: AsientoBorrador, cuentas: Cuenta[]): string[] {
  const errores: string[] = [];
  if (!esFechaValida(a.fecha)) errores.push('La fecha no es válida.');
  if (!a.glosa.trim()) errores.push('Escribe una glosa que explique la operación.');
  const lineas = a.lineas.filter((l) => l.cuenta || l.debe || l.haber);
  if (lineas.length < 2) errores.push('Un asiento necesita al menos dos líneas (una al Debe y otra al Haber).');
  const codigos = new Set(cuentas.map((c) => c.codigo));
  lineas.forEach((l, i) => {
    const n = i + 1;
    if (!l.cuenta) errores.push(`Línea ${n}: elige una cuenta.`);
    else if (!codigos.has(l.cuenta)) errores.push(`Línea ${n}: la cuenta ${l.cuenta} no existe en el plan de cuentas.`);
    if (!Number.isInteger(l.debe) || !Number.isInteger(l.haber) || l.debe < 0 || l.haber < 0)
      errores.push(`Línea ${n}: los montos deben ser pesos enteros y positivos.`);
    else if (l.debe > 0 && l.haber > 0) errores.push(`Línea ${n}: una línea va al Debe o al Haber, no a los dos.`);
    else if (l.debe === 0 && l.haber === 0) errores.push(`Línea ${n}: falta el monto.`);
  });
  const t = totalesAsiento(lineas);
  if (lineas.length >= 2 && t.diferencia !== 0)
    errores.push(`No cuadra: el Debe suma ${t.debe.toLocaleString('es-CL')} y el Haber ${t.haber.toLocaleString('es-CL')} (diferencia ${Math.abs(t.diferencia).toLocaleString('es-CL')}).`);
  return errores;
}

// ---------- Utilidades ----------

export function asientosHasta(asientos: Asiento[], hasta?: string, desde?: string): Asiento[] {
  return asientos
    .filter((a) => (!hasta || a.fecha <= hasta) && (!desde || a.fecha >= desde))
    .sort((x, y) => (x.fecha === y.fecha ? x.numero - y.numero : x.fecha < y.fecha ? -1 : 1));
}

export interface SumaCuenta {
  debe: number;
  haber: number;
}

export function sumasPorCuenta(asientos: Asiento[]): Map<string, SumaCuenta> {
  const m = new Map<string, SumaCuenta>();
  for (const a of asientos)
    for (const l of a.lineas) {
      const s = m.get(l.cuenta) ?? { debe: 0, haber: 0 };
      s.debe += l.debe;
      s.haber += l.haber;
      m.set(l.cuenta, s);
    }
  return m;
}

/** Saldo con su signo natural: deudor para activo y pérdida, acreedor para el resto. */
export function saldoNatural(tipo: TipoCuenta, s: SumaCuenta): number {
  return tipo === 'activo' || tipo === 'perdida' ? s.debe - s.haber : s.haber - s.debe;
}

export function siguienteNumero(asientos: Asiento[]): number {
  return asientos.reduce((m, a) => Math.max(m, a.numero), 0) + 1;
}

// ---------- Libro Mayor ----------

export interface MovimientoMayor {
  asientoId: string;
  numero: number;
  fecha: string;
  glosa: string;
  debe: number;
  haber: number;
  /** Saldo acumulado deudor (+) o acreedor (-). */
  saldo: number;
}

export function libroMayor(asientos: Asiento[], cuenta: string, hasta?: string): MovimientoMayor[] {
  let saldo = 0;
  const out: MovimientoMayor[] = [];
  for (const a of asientosHasta(asientos, hasta))
    for (const l of a.lineas)
      if (l.cuenta === cuenta) {
        saldo += l.debe - l.haber;
        out.push({ asientoId: a.id, numero: a.numero, fecha: a.fecha, glosa: l.detalle || a.glosa, debe: l.debe, haber: l.haber, saldo });
      }
  return out;
}

// ---------- Balance de 8 columnas ----------

export interface FilaBalance {
  codigo: string;
  nombre: string;
  debitos: number;
  creditos: number;
  deudor: number;
  acreedor: number;
  activo: number;
  pasivo: number;
  perdida: number;
  ganancia: number;
}

export interface BalanceOcho {
  filas: FilaBalance[];
  sumas: Omit<FilaBalance, 'codigo' | 'nombre'>;
  /** Positivo = utilidad; negativo = pérdida. */
  resultado: number;
  totales: { activo: number; pasivo: number; perdida: number; ganancia: number };
  cuadra: boolean;
}

export function balanceOchoColumnas(cuentas: Cuenta[], asientos: Asiento[], hasta?: string): BalanceOcho {
  const sumas = sumasPorCuenta(asientosHasta(asientos, hasta));
  const filas: FilaBalance[] = [];
  for (const c of cuentas) {
    const s = sumas.get(c.codigo);
    if (!s || (s.debe === 0 && s.haber === 0)) continue;
    const dif = s.debe - s.haber;
    const deudor = dif > 0 ? dif : 0;
    const acreedor = dif < 0 ? -dif : 0;
    const inventario = c.tipo === 'activo' || c.tipo === 'pasivo' || c.tipo === 'patrimonio';
    filas.push({
      codigo: c.codigo,
      nombre: c.nombre,
      debitos: s.debe,
      creditos: s.haber,
      deudor,
      acreedor,
      activo: inventario ? deudor : 0,
      pasivo: inventario ? acreedor : 0,
      perdida: inventario ? 0 : deudor,
      ganancia: inventario ? 0 : acreedor,
    });
  }
  const suma = (k: keyof Omit<FilaBalance, 'codigo' | 'nombre'>) => filas.reduce((t, f) => t + f[k], 0);
  const s = {
    debitos: suma('debitos'),
    creditos: suma('creditos'),
    deudor: suma('deudor'),
    acreedor: suma('acreedor'),
    activo: suma('activo'),
    pasivo: suma('pasivo'),
    perdida: suma('perdida'),
    ganancia: suma('ganancia'),
  };
  const resultado = s.ganancia - s.perdida;
  // La utilidad se suma al pasivo (patrimonio) y a las pérdidas para igualar; la pérdida, al revés.
  const totales = {
    activo: s.activo + (resultado < 0 ? -resultado : 0),
    pasivo: s.pasivo + (resultado > 0 ? resultado : 0),
    perdida: s.perdida + (resultado > 0 ? resultado : 0),
    ganancia: s.ganancia + (resultado < 0 ? -resultado : 0),
  };
  const cuadra =
    s.debitos === s.creditos && s.deudor === s.acreedor && totales.activo === totales.pasivo && totales.perdida === totales.ganancia;
  return { filas, sumas: s, resultado, totales, cuadra };
}

// ---------- Estado de Resultados ----------

export interface LineaResultado {
  codigo: string;
  nombre: string;
  monto: number;
}

export interface EstadoResultados {
  ingresos: LineaResultado[];
  totalIngresos: number;
  costoVentas: number;
  margenBruto: number;
  gastos: LineaResultado[];
  totalGastos: number;
  resultado: number;
  /** Margen bruto sobre ventas, en %; null si no hay ventas (N/D). */
  margenPorcentaje: number | null;
  hayMovimientos: boolean;
}

export function estadoResultados(cuentas: Cuenta[], asientos: Asiento[], desde?: string, hasta?: string): EstadoResultados {
  const sumas = sumasPorCuenta(asientosHasta(asientos, hasta, desde));
  const ingresos: LineaResultado[] = [];
  const gastos: LineaResultado[] = [];
  let costoVentas = 0;
  let hayMovimientos = false;
  for (const c of cuentas) {
    const s = sumas.get(c.codigo);
    if (!s) continue;
    if (c.tipo === 'ganancia') {
      hayMovimientos = true;
      ingresos.push({ codigo: c.codigo, nombre: c.nombre, monto: s.haber - s.debe });
    } else if (c.tipo === 'perdida') {
      hayMovimientos = true;
      if (c.codigo === CUENTAS_CLAVE.costoVentas) costoVentas += s.debe - s.haber;
      else gastos.push({ codigo: c.codigo, nombre: c.nombre, monto: s.debe - s.haber });
    }
  }
  const totalIngresos = ingresos.reduce((t, l) => t + l.monto, 0);
  const totalGastos = gastos.reduce((t, l) => t + l.monto, 0);
  const ventas = ingresos.find((l) => l.codigo === CUENTAS_CLAVE.ventas)?.monto ?? 0;
  const margenBruto = totalIngresos - costoVentas;
  return {
    ingresos,
    totalIngresos,
    costoVentas,
    margenBruto,
    gastos,
    totalGastos,
    resultado: margenBruto - totalGastos,
    margenPorcentaje: ventas !== 0 ? Math.round(((ventas - costoVentas) / ventas) * 1000) / 10 : null,
    hayMovimientos,
  };
}

// ---------- Libros de compras y ventas y F29 ----------

export function signoDocumento(d: Documento): number {
  return d.tipo === 'nota_credito' ? -1 : 1;
}

export function documentosDelPeriodo(documentos: Documento[], periodo: string, libro: Documento['libro']): Documento[] {
  return documentos
    .filter((d) => d.libro === libro && d.fecha.startsWith(periodo))
    .sort((a, b) => (a.fecha === b.fecha ? a.folio - b.folio : a.fecha < b.fecha ? -1 : 1));
}

export interface F29 {
  periodo: string;
  debitoContable: number;
  creditoContable: number;
  debitoRegistro: number;
  creditoRegistro: number;
  /** Débito − crédito según contabilidad. */
  ivaDeterminado: number;
  ivaAPagar: number;
  remanente: number;
  ventasNetas: number;
  ppmTasa: number;
  ppm: number;
  totalAPagar: number;
  /** El registro de compras y ventas coincide con la contabilidad. */
  cuadraConRegistro: boolean;
  hayRegistro: boolean;
  hayMovimientos: boolean;
}

export function calcularF29(estado: EstadoErp, periodo = estado.config.periodo): F29 {
  const delMes = asientosHasta(estado.asientos, finDePeriodo(periodo), `${periodo}-01`);
  const sumas = sumasPorCuenta(delMes);
  const df = sumas.get(CUENTAS_CLAVE.ivaDebito) ?? { debe: 0, haber: 0 };
  const cf = sumas.get(CUENTAS_CLAVE.ivaCredito) ?? { debe: 0, haber: 0 };
  const vt = sumas.get(CUENTAS_CLAVE.ventas) ?? { debe: 0, haber: 0 };
  const debitoContable = df.haber - df.debe;
  const creditoContable = cf.debe - cf.haber;
  const ventas = documentosDelPeriodo(estado.documentos, periodo, 'venta');
  const compras = documentosDelPeriodo(estado.documentos, periodo, 'compra');
  const debitoRegistro = ventas.reduce((t, d) => t + signoDocumento(d) * d.iva, 0);
  const creditoRegistro = compras.reduce((t, d) => t + signoDocumento(d) * d.iva, 0);
  const ivaDeterminado = debitoContable - creditoContable;
  const ventasNetas = vt.haber - vt.debe;
  const ppmTasa = estado.config.ppmTasa;
  const ppm = Math.round((ventasNetas * ppmTasa) / 100);
  const ivaAPagar = Math.max(ivaDeterminado, 0);
  return {
    periodo,
    debitoContable,
    creditoContable,
    debitoRegistro,
    creditoRegistro,
    ivaDeterminado,
    ivaAPagar,
    remanente: Math.max(-ivaDeterminado, 0),
    ventasNetas,
    ppmTasa,
    ppm,
    totalAPagar: ivaAPagar + ppm,
    cuadraConRegistro: debitoRegistro === debitoContable && creditoRegistro === creditoContable,
    hayRegistro: ventas.length + compras.length > 0,
    hayMovimientos: delMes.length > 0,
  };
}

// ---------- Tesorería ----------

export interface MovimientoTesoreria {
  asientoId: string;
  numero: number;
  fecha: string;
  glosa: string;
  cuenta: string;
  ingreso: number;
  egreso: number;
}

export function movimientosTesoreria(asientos: Asiento[], hasta?: string): MovimientoTesoreria[] {
  const out: MovimientoTesoreria[] = [];
  for (const a of asientosHasta(asientos, hasta))
    for (const l of a.lineas)
      if (l.cuenta === CUENTAS_CLAVE.caja || l.cuenta === CUENTAS_CLAVE.banco)
        out.push({ asientoId: a.id, numero: a.numero, fecha: a.fecha, glosa: l.detalle || a.glosa, cuenta: l.cuenta, ingreso: l.debe, egreso: l.haber });
  return out;
}

// ---------- Indicadores gerenciales ----------

export interface Indicadores {
  ventas: number;
  resultado: number;
  margenPorcentaje: number | null;
  disponible: number;
  activoCirculante: number;
  pasivoCirculante: number;
  liquidez: number | null;
  capitalDeTrabajo: number;
  pasivoTotal: number;
  patrimonio: number;
  endeudamiento: number | null;
  ivaAPagar: number;
  porCobrar: number;
  porPagar: number;
}

export function indicadores(estado: EstadoErp): Indicadores {
  const hasta = finDePeriodo(estado.config.periodo);
  const anio = estado.config.periodo.slice(0, 4);
  const sumas = sumasPorCuenta(asientosHasta(estado.asientos, hasta));
  const saldo = (codigo: string) => {
    const c = estado.cuentas.find((x) => x.codigo === codigo);
    const s = sumas.get(codigo);
    return c && s ? saldoNatural(c.tipo, s) : 0;
  };
  let activoCirculante = 0;
  let pasivoCirculante = 0;
  let pasivoTotal = 0;
  let patrimonio = 0;
  for (const c of estado.cuentas) {
    const s = sumas.get(c.codigo);
    if (!s) continue;
    const v = saldoNatural(c.tipo, s);
    if (c.tipo === 'activo' && c.plazo === 'corto') activoCirculante += v;
    if (c.tipo === 'pasivo') {
      pasivoTotal += v;
      if (c.plazo === 'corto') pasivoCirculante += v;
    }
    if (c.tipo === 'patrimonio') patrimonio += v;
  }
  const er = estadoResultados(estado.cuentas, estado.asientos, `${anio}-01-01`, hasta);
  // El resultado del ejercicio aún no cerrado también es patrimonio.
  patrimonio += er.resultado;
  const f29 = calcularF29(estado);
  return {
    ventas: er.ingresos.find((l) => l.codigo === CUENTAS_CLAVE.ventas)?.monto ?? 0,
    resultado: er.resultado,
    margenPorcentaje: er.margenPorcentaje,
    disponible: saldo(CUENTAS_CLAVE.caja) + saldo(CUENTAS_CLAVE.banco),
    activoCirculante,
    pasivoCirculante,
    liquidez: pasivoCirculante > 0 ? Math.round((activoCirculante / pasivoCirculante) * 100) / 100 : null,
    capitalDeTrabajo: activoCirculante - pasivoCirculante,
    pasivoTotal,
    patrimonio,
    endeudamiento: patrimonio > 0 ? Math.round((pasivoTotal / patrimonio) * 100) / 100 : null,
    ivaAPagar: f29.ivaAPagar,
    porCobrar: saldo(CUENTAS_CLAVE.clientes),
    porPagar: saldo(CUENTAS_CLAVE.proveedores),
  };
}
