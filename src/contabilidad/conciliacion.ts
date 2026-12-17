// Conciliación bancaria: compara la cuenta Banco del Libro Mayor con la cartola del banco.
import type { Asiento, LineaCartola } from './tipos';
import { CUENTAS_CLAVE } from './planCuentas';
import { libroMayor, type MovimientoMayor } from './motor';

export interface Pareja {
  libro: MovimientoMayor;
  cartola: LineaCartola;
}

export interface Conciliacion {
  parejas: Pareja[];
  /** En el libro y no en el banco, con cargo al Debe: depósitos en tránsito. */
  depositosEnTransito: MovimientoMayor[];
  /** En el libro y no en el banco, al Haber: cheques girados y no cobrados. */
  chequesNoCobrados: MovimientoMayor[];
  /** En el banco y no en el libro: abonos (entradas) no contabilizados. */
  abonosNoContabilizados: LineaCartola[];
  /** En el banco y no en el libro: cargos (salidas) no contabilizados. */
  cargosNoContabilizados: LineaCartola[];
  saldoLibro: number;
  saldoCartola: number;
  saldoAjustadoCartola: number;
  saldoAjustadoLibro: number;
  cuadra: boolean;
  hayCartola: boolean;
}

function diasEntre(a: string, b: string): number {
  return Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
}

/**
 * Empareja cada movimiento del libro con una línea de la cartola del mismo monto y sentido
 * (Debe del libro = abono del banco; Haber del libro = cargo del banco), eligiendo la fecha más cercana.
 */
export function conciliar(asientos: Asiento[], cartola: LineaCartola[], saldoInicialCartola: number, hasta?: string): Conciliacion {
  const libro = libroMayor(asientos, CUENTAS_CLAVE.banco, hasta);
  const lineas = cartola.filter((c) => !hasta || c.fecha <= hasta).sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  const usadas = new Set<string>();
  const parejas: Pareja[] = [];
  const sinPareja: MovimientoMayor[] = [];
  for (const m of libro) {
    const esEntrada = m.debe > 0;
    const monto = esEntrada ? m.debe : m.haber;
    let mejor: LineaCartola | null = null;
    for (const c of lineas) {
      if (usadas.has(c.id)) continue;
      const montoCartola = esEntrada ? c.abono : c.cargo;
      if (montoCartola !== monto) continue;
      if (!mejor || diasEntre(c.fecha, m.fecha) < diasEntre(mejor.fecha, m.fecha)) mejor = c;
    }
    if (mejor) {
      usadas.add(mejor.id);
      parejas.push({ libro: m, cartola: mejor });
    } else sinPareja.push(m);
  }
  const restoCartola = lineas.filter((c) => !usadas.has(c.id));
  const depositosEnTransito = sinPareja.filter((m) => m.debe > 0);
  const chequesNoCobrados = sinPareja.filter((m) => m.haber > 0);
  const abonosNoContabilizados = restoCartola.filter((c) => c.abono > 0);
  const cargosNoContabilizados = restoCartola.filter((c) => c.cargo > 0);
  const suma = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((t, x) => t + f(x), 0);
  const saldoLibro = libro.length ? libro[libro.length - 1].saldo : 0;
  const saldoCartola = saldoInicialCartola + suma(lineas, (c) => c.abono - c.cargo);
  const saldoAjustadoCartola = saldoCartola + suma(depositosEnTransito, (m) => m.debe) - suma(chequesNoCobrados, (m) => m.haber);
  const saldoAjustadoLibro = saldoLibro + suma(abonosNoContabilizados, (c) => c.abono) - suma(cargosNoContabilizados, (c) => c.cargo);
  return {
    parejas,
    depositosEnTransito,
    chequesNoCobrados,
    abonosNoContabilizados,
    cargosNoContabilizados,
    saldoLibro,
    saldoCartola,
    saldoAjustadoCartola,
    saldoAjustadoLibro,
    cuadra: saldoAjustadoCartola === saldoAjustadoLibro,
    hayCartola: lineas.length > 0,
  };
}
