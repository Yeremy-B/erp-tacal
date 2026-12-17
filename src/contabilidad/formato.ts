// Formatos chilenos: pesos, fechas y RUT.

const formatoPesos = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });

/** $1.234.567; los negativos como -$1.234 */
export function pesos(monto: number): string {
  const n = Math.round(monto);
  return (n < 0 ? '-$' : '$') + formatoPesos.format(Math.abs(n));
}

/** 1.234.567 sin signo peso (para tablas). Cero se muestra como "0". */
export function numero(monto: number): string {
  return formatoPesos.format(Math.round(monto));
}

/** AAAA-MM-DD → DD-MM-AAAA */
export function fechaChile(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : iso;
}

export function esFechaValida(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "2026-11" → "noviembre 2026" */
export function nombrePeriodo(periodo: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo);
  if (!m) return periodo;
  return `${MESES[Number(m[2]) - 1]} ${m[1]}`;
}

/** Último día del período, en ISO. */
export function finDePeriodo(periodo: string): string {
  const [a, m] = periodo.split('-').map(Number);
  const ultimo = new Date(a, m, 0).getDate();
  return `${periodo}-${String(ultimo).padStart(2, '0')}`;
}

/** Normaliza un RUT a 12.345.678-9 si el dígito verificador es correcto; si no, null. */
export function normalizarRut(texto: string): string | null {
  const limpio = texto.replace(/[.\s-]/g, '').toUpperCase();
  if (!/^\d{1,8}[0-9K]$/.test(limpio)) return null;
  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  if (dvRut(cuerpo) !== dv) return null;
  return Number(cuerpo).toLocaleString('es-CL') + '-' + dv;
}

export function dvRut(cuerpo: string): string {
  let suma = 0;
  let factor = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const resto = 11 - (suma % 11);
  return resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
}

/** Lee un monto escrito por una persona: "1.234.567", "$ 1234567", "1234567". Solo enteros. */
export function leerMonto(texto: string): number | null {
  const t = texto.replace(/[$\s.]/g, '');
  if (t === '') return 0;
  if (!/^-?\d+$/.test(t)) return null;
  return Number(t);
}

let contador = 0;
export function nuevoId(prefijo = 'id'): string {
  contador += 1;
  return `${prefijo}-${Date.now().toString(36)}-${contador.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
