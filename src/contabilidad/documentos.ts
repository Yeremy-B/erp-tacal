// Documentos de compra y venta: cálculo de IVA y asiento sugerido.
import type { Asiento, Documento, LineaAsiento } from './tipos';
import { CUENTAS_CLAVE } from './planCuentas';

export const TASA_IVA = 19;

export const NOMBRE_TIPO_DOC: Record<Documento['tipo'], string> = {
  factura: 'Factura',
  factura_exenta: 'Factura exenta',
  boleta: 'Boleta',
  nota_credito: 'Nota de crédito',
};

export const NOMBRE_MEDIO: Record<Documento['medio'], string> = {
  credito: 'A crédito',
  caja: 'Contado (Caja)',
  banco: 'Contado (Banco)',
};

export function ivaDe(neto: number): number {
  return Math.round((neto * TASA_IVA) / 100);
}

/** Separa un total con IVA incluido en neto e IVA (boletas). */
export function desglosarTotal(total: number): { neto: number; iva: number } {
  const neto = Math.round(total / (1 + TASA_IVA / 100));
  return { neto, iva: total - neto };
}

/**
 * Asiento que corresponde a un documento. Una nota de crédito invierte el asiento.
 * No incluye el costo de venta: ese asiento lo hace el alumno aparte (o en el mismo asiento, editándolo).
 */
export function lineasDeDocumento(d: Documento): LineaAsiento[] {
  const contraparte =
    d.medio === 'caja' ? CUENTAS_CLAVE.caja : d.medio === 'banco' ? CUENTAS_CLAVE.banco : d.libro === 'venta' ? CUENTAS_CLAVE.clientes : CUENTAS_CLAVE.proveedores;
  const base = d.neto + d.exento;
  let lineas: LineaAsiento[];
  if (d.libro === 'venta') {
    lineas = [
      { cuenta: contraparte, debe: d.total, haber: 0 },
      { cuenta: d.cuentaContrapartida || CUENTAS_CLAVE.ventas, debe: 0, haber: base },
    ];
    if (d.iva) lineas.push({ cuenta: CUENTAS_CLAVE.ivaDebito, debe: 0, haber: d.iva });
  } else {
    lineas = [{ cuenta: d.cuentaContrapartida || CUENTAS_CLAVE.mercaderias, debe: base, haber: 0 }];
    if (d.iva) lineas.push({ cuenta: CUENTAS_CLAVE.ivaCredito, debe: d.iva, haber: 0 });
    lineas.push({ cuenta: contraparte, debe: 0, haber: d.total });
  }
  lineas = lineas.filter((l) => l.debe || l.haber);
  if (d.tipo === 'nota_credito') lineas = lineas.map((l) => ({ ...l, debe: l.haber, haber: l.debe }));
  return lineas;
}

export function asientoDeDocumento(d: Documento, id: string, numero: number): Asiento {
  const tipo = NOMBRE_TIPO_DOC[d.tipo].toLowerCase();
  return {
    id,
    numero,
    fecha: d.fecha,
    glosa: `${d.libro === 'venta' ? 'Venta' : 'Compra'}: ${tipo} N° ${d.folio} ${d.razonSocial}`.trim(),
    movimientoCaso: null,
    origen: 'documento',
    lineas: lineasDeDocumento(d),
  };
}
