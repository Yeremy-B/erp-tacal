// Corrector automático del caso práctico.
// Compara, movimiento por movimiento, el efecto neto de los asientos del alumno en cada cuenta
// con la solución. El orden de las líneas no importa, y un movimiento puede registrarse en uno o más asientos.
import type { Asiento, Cuenta, EstadoErp, LineaAsiento } from './tipos';
import { MOVIMIENTOS_CASO, PERIODO_CASO, RESULTADOS_ESPERADOS } from './caso';
import { balanceOchoColumnas, calcularF29, estadoResultados, libroMayor } from './motor';
import { conciliar } from './conciliacion';
import { CUENTAS_CLAVE } from './planCuentas';
import { finDePeriodo, pesos } from './formato';

export type EstadoMovimiento = 'correcto' | 'incorrecto' | 'pendiente';

export interface RevisionMovimiento {
  n: number;
  estado: EstadoMovimiento;
  /** Números de asiento del alumno que se consideraron. */
  asientos: number[];
  /** El asiento no tenía el N° de movimiento, pero el corrector lo reconoció. */
  reconocidoSolo: boolean;
  observaciones: string[];
  fechaDistinta: boolean;
}

export interface Chequeo {
  id: string;
  texto: string;
  esperado: string;
  obtenido: string;
  ok: boolean;
}

export interface RevisionCaso {
  movimientos: RevisionMovimiento[];
  correctos: number;
  total: number;
  chequeos: Chequeo[];
  /** Asientos del período que no corresponden a ningún movimiento del caso. */
  asientosSinMovimiento: number[];
}

export function efectoNeto(lineas: LineaAsiento[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of lineas) m.set(l.cuenta, (m.get(l.cuenta) ?? 0) + l.debe - l.haber);
  for (const [k, v] of m) if (v === 0) m.delete(k);
  return m;
}

function mismoEfecto(a: Map<string, number>, b: Map<string, number>): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) if (b.get(k) !== v) return false;
  return true;
}

function lado(v: number): string {
  return v > 0 ? 'Debe' : 'Haber';
}

function observar(alumno: Map<string, number>, solucion: Map<string, number>, nombre: (c: string) => string): string[] {
  const obs: string[] = [];
  for (const [cuenta, esperado] of solucion) {
    const real = alumno.get(cuenta);
    if (real === undefined) obs.push(`Falta la cuenta ${nombre(cuenta)}, que va al ${lado(esperado)}.`);
    else if (Math.sign(real) !== Math.sign(esperado)) obs.push(`${nombre(cuenta)} va al ${lado(esperado)}, no al ${lado(real)}.`);
    else if (real !== esperado) obs.push(`${nombre(cuenta)} está en el lado correcto, pero el monto no es el esperado.`);
  }
  for (const cuenta of alumno.keys())
    if (!solucion.has(cuenta)) obs.push(`La cuenta ${nombre(cuenta)} no va en este movimiento.`);
  return obs;
}

export function revisarCaso(estado: EstadoErp): RevisionCaso {
  const nombre = (codigo: string) => {
    const c = estado.cuentas.find((x: Cuenta) => x.codigo === codigo);
    return c ? `${c.codigo} ${c.nombre}` : codigo;
  };
  const delCaso = estado.asientos.filter((a) => a.fecha.startsWith(PERIODO_CASO));
  const porMovimiento = new Map<number, Asiento[]>();
  const sinEtiqueta: Asiento[] = [];
  for (const a of delCaso) {
    const n = a.movimientoCaso;
    if (n && MOVIMIENTOS_CASO.some((m) => m.n === n)) porMovimiento.set(n, [...(porMovimiento.get(n) ?? []), a]);
    else sinEtiqueta.push(a);
  }
  // Reconoce asientos sin N° de movimiento que coinciden exactamente con un movimiento sin registrar.
  const reconocidos = new Set<number>();
  const usados = new Set<string>();
  for (const m of MOVIMIENTOS_CASO) {
    if (porMovimiento.has(m.n)) continue;
    const sol = efectoNeto(m.solucion);
    const hallado = sinEtiqueta.find((a) => !usados.has(a.id) && mismoEfecto(efectoNeto(a.lineas), sol));
    if (hallado) {
      usados.add(hallado.id);
      porMovimiento.set(m.n, [hallado]);
      reconocidos.add(m.n);
    }
  }

  const movimientos: RevisionMovimiento[] = MOVIMIENTOS_CASO.map((m) => {
    const propios = porMovimiento.get(m.n) ?? [];
    if (propios.length === 0)
      return { n: m.n, estado: 'pendiente', asientos: [], reconocidoSolo: false, observaciones: [], fechaDistinta: false };
    const alumno = efectoNeto(propios.flatMap((a) => a.lineas));
    const sol = efectoNeto(m.solucion);
    const ok = mismoEfecto(alumno, sol);
    const fechaDistinta = propios.some((a) => a.fecha !== m.fecha);
    const observaciones = ok ? [] : observar(alumno, sol, nombre);
    if (fechaDistinta) observaciones.push(`La fecha del enunciado es ${m.fecha.split('-').reverse().join('-')}.`);
    return {
      n: m.n,
      estado: ok ? 'correcto' : 'incorrecto',
      asientos: propios.map((a) => a.numero).sort((x, y) => x - y),
      reconocidoSolo: reconocidos.has(m.n),
      observaciones,
      fechaDistinta,
    };
  });

  const hasta = finDePeriodo(PERIODO_CASO);
  const balance = balanceOchoColumnas(estado.cuentas, estado.asientos, hasta);
  const er = estadoResultados(estado.cuentas, estado.asientos, `${PERIODO_CASO}-01`, hasta);
  const f29 = calcularF29(estado, PERIODO_CASO);
  const banco = libroMayor(estado.asientos, CUENTAS_CLAVE.banco, hasta);
  const saldoBanco = banco.length ? banco[banco.length - 1].saldo : 0;
  const conc = conciliar(estado.asientos, estado.cartola, estado.config.saldoInicialCartola, hasta);
  const E = RESULTADOS_ESPERADOS;
  const hayAsientos = delCaso.length > 0;
  const chequeos: Chequeo[] = [
    { id: 'balance', texto: 'El Balance de 8 columnas cuadra', esperado: 'Sí', obtenido: hayAsientos ? (balance.cuadra ? 'Sí' : 'No') : 'N/D', ok: hayAsientos && balance.cuadra },
    { id: 'iva', texto: 'IVA a pagar en el F29 de noviembre', esperado: pesos(E.ivaAPagar), obtenido: hayAsientos ? pesos(f29.ivaAPagar) : 'N/D', ok: f29.ivaAPagar === E.ivaAPagar },
    { id: 'resultado', texto: 'Resultado del mes (utilidad)', esperado: pesos(E.resultado), obtenido: er.hayMovimientos ? pesos(er.resultado) : 'N/D', ok: er.resultado === E.resultado },
    { id: 'banco', texto: 'Saldo de Banco según libros al 30-11-2026', esperado: pesos(E.banco), obtenido: banco.length ? pesos(saldoBanco) : 'N/D', ok: saldoBanco === E.banco },
    { id: 'conciliacion', texto: 'La conciliación bancaria cuadra', esperado: 'Sí', obtenido: banco.length && conc.hayCartola ? (conc.cuadra ? 'Sí' : 'No') : 'N/D', ok: banco.length > 0 && conc.hayCartola && conc.cuadra },
  ];
  return {
    movimientos,
    correctos: movimientos.filter((m) => m.estado === 'correcto').length,
    total: MOVIMIENTOS_CASO.length,
    chequeos,
    asientosSinMovimiento: sinEtiqueta.filter((a) => !usados.has(a.id)).map((a) => a.numero),
  };
}
