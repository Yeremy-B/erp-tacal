// Caso práctico de noviembre 2026 para Comercializadora Andina Gourmet SpA.
// Empresa y caso ficticios, solo para practicar. Sin validez tributaria.
import type { Asiento, Documento, Empresa, LineaAsiento, LineaCartola } from './tipos';

export const EMPRESA_CASO: Empresa = {
  razonSocial: 'Comercializadora Andina Gourmet SpA',
  // Dato tal como viene en el enunciado del profesor.
  rut: '77.450.890-3',
  giro: 'Comercialización de productos gourmet',
  alumno: '',
};

export const PERIODO_CASO = '2026-11';

export interface MovimientoCaso {
  n: number;
  fecha: string;
  glosa: string;
  enunciado: string;
  /** Pista breve que se muestra si el asiento no está bien. */
  pista: string;
  solucion: LineaAsiento[];
}

const L = (cuenta: string, debe: number, haber: number): LineaAsiento => ({ cuenta, debe, haber });

export const MOVIMIENTOS_CASO: MovimientoCaso[] = [
  {
    n: 1,
    glosa: 'Aporte inicial de los socios',
    fecha: '2026-11-01',
    enunciado:
      'Inicio de actividades. Los socios aportan $10.000.000 depositados en la cuenta corriente, $500.000 en efectivo, mercaderías por $3.000.000 y muebles por $1.500.000.',
    pista: 'Cada bien que entra va al Debe de su cuenta de activo; el total aportado va al Haber de Capital.',
    solucion: [L('1.1.02', 10_000_000, 0), L('1.1.01', 500_000, 0), L('1.1.04', 3_000_000, 0), L('1.2.01', 1_500_000, 0), L('3.1.01', 0, 15_000_000)],
  },
  {
    n: 2,
    glosa: 'Compra de mercaderías, factura N° 1520',
    fecha: '2026-11-03',
    enunciado:
      'Compra a crédito de mercaderías a Viñedos y Aceites del Maule Ltda. (RUT 76.384.512-5), factura N° 1520: neto $2.000.000 más IVA. Vence a 30 días.',
    pista: 'Mercaderías por el neto y IVA Crédito Fiscal por el 19 %, contra Proveedores por el total.',
    solucion: [L('1.1.04', 2_000_000, 0), L('1.1.05', 380_000, 0), L('2.1.01', 0, 2_380_000)],
  },
  {
    n: 3,
    glosa: 'Venta a crédito, factura N° 101',
    fecha: '2026-11-05',
    enunciado:
      'Vende a crédito a Restaurante El Mirador Ltda. (RUT 77.120.345-0), factura N° 101: neto $3.000.000 más IVA. Las mercaderías vendidas costaron $1.800.000 (inventario permanente).',
    pista: 'Clientes por el total contra Ventas e IVA Débito Fiscal. En el mismo asiento, Costo de ventas contra Mercaderías por el costo.',
    solucion: [L('1.1.03', 3_570_000, 0), L('5.1.01', 1_800_000, 0), L('4.1.01', 0, 3_000_000), L('2.1.02', 0, 570_000), L('1.1.04', 0, 1_800_000)],
  },
  {
    n: 4,
    glosa: 'Ventas del día con boletas',
    fecha: '2026-11-08',
    enunciado:
      'Ventas del local con boletas (resumen del día): total $476.000 IVA incluido, pagado en efectivo. Las mercaderías vendidas costaron $240.000.',
    pista: 'Saca el neto dividiendo el total por 1,19. Caja al Debe; Ventas e IVA Débito al Haber; y el costo como en el movimiento 3.',
    solucion: [L('1.1.01', 476_000, 0), L('5.1.01', 240_000, 0), L('4.1.01', 0, 400_000), L('2.1.02', 0, 76_000), L('1.1.04', 0, 240_000)],
  },
  {
    n: 5,
    glosa: 'Pago arriendo noviembre, factura exenta N° 88',
    fecha: '2026-11-10',
    enunciado:
      'Paga por transferencia el arriendo del local de noviembre a Inmobiliaria Los Andes SpA (RUT 76.902.118-3), factura exenta N° 88 por $450.000.',
    pista: 'Una factura exenta no tiene IVA: todo el monto es gasto de Arriendos, pagado desde Banco.',
    solucion: [L('5.2.02', 450_000, 0), L('1.1.02', 0, 450_000)],
  },
  {
    n: 6,
    glosa: 'Cobro factura N° 101',
    fecha: '2026-11-15',
    enunciado: 'Restaurante El Mirador Ltda. paga por transferencia la factura N° 101 completa.',
    pista: 'Entra plata al Banco y baja lo que el cliente debía.',
    solucion: [L('1.1.02', 3_570_000, 0), L('1.1.03', 0, 3_570_000)],
  },
  {
    n: 7,
    glosa: 'Abono a proveedor, cheque N° 2045',
    fecha: '2026-11-18',
    enunciado: 'Abona $1.190.000 a Viñedos y Aceites del Maule Ltda. con el cheque N° 2045.',
    pista: 'Baja la deuda con Proveedores y sale plata del Banco (el cheque se gira contra la cuenta corriente).',
    solucion: [L('2.1.01', 1_190_000, 0), L('1.1.02', 0, 1_190_000)],
  },
  {
    n: 8,
    glosa: 'Pago luz octubre, factura N° 77341',
    fecha: '2026-11-20',
    enunciado:
      'Recibe y paga por transferencia la factura N° 77341 de Eléctrica del Valle S.A. (RUT 96.540.233-0) por el consumo de octubre: neto $120.000 más IVA.',
    pista: 'Gastos básicos por el neto e IVA Crédito Fiscal por el IVA, contra Banco por el total.',
    solucion: [L('5.2.03', 120_000, 0), L('1.1.05', 22_800, 0), L('1.1.02', 0, 142_800)],
  },
  {
    n: 9,
    glosa: 'Depósito de efectivo en el banco',
    fecha: '2026-11-25',
    enunciado: 'Deposita en la cuenta corriente $400.000 del efectivo de caja.',
    pista: 'Es un traspaso: entra al Banco y sale de Caja. No es ingreso ni gasto.',
    solucion: [L('1.1.02', 400_000, 0), L('1.1.01', 0, 400_000)],
  },
  {
    n: 10,
    glosa: 'Comisión bancaria de noviembre',
    fecha: '2026-11-30',
    enunciado: 'La cartola del banco muestra un cargo de $12.000 por comisión de mantención de la cuenta corriente.',
    pista: 'Es un gasto (Gastos bancarios) que el banco ya descontó de la cuenta.',
    solucion: [L('5.2.04', 12_000, 0), L('1.1.02', 0, 12_000)],
  },
];

/** Cifras que el alumno debería obtener al terminar el caso. */
export const RESULTADOS_ESPERADOS = {
  ivaDebito: 646_000,
  ivaCredito: 402_800,
  ivaAPagar: 243_200,
  ventas: 3_400_000,
  costoVentas: 2_040_000,
  resultado: 778_000,
  banco: 12_175_200,
  caja: 576_000,
  saldoCartola: 13_365_200,
};

/** Cartola del banco de noviembre (dato del caso). El cheque N° 2045 aún no se cobra. */
export function cartolaCaso(): LineaCartola[] {
  return [
    { id: 'cart-1', fecha: '2026-11-01', descripcion: 'Depósito aporte de socios', cargo: 0, abono: 10_000_000 },
    { id: 'cart-2', fecha: '2026-11-10', descripcion: 'Transferencia a Inmobiliaria Los Andes SpA', cargo: 450_000, abono: 0 },
    { id: 'cart-3', fecha: '2026-11-15', descripcion: 'Transferencia recibida Restaurante El Mirador', cargo: 0, abono: 3_570_000 },
    { id: 'cart-4', fecha: '2026-11-20', descripcion: 'Transferencia a Eléctrica del Valle S.A.', cargo: 142_800, abono: 0 },
    { id: 'cart-5', fecha: '2026-11-26', descripcion: 'Depósito en efectivo', cargo: 0, abono: 400_000 },
    { id: 'cart-6', fecha: '2026-11-30', descripcion: 'Comisión mantención cuenta corriente', cargo: 12_000, abono: 0 },
  ];
}

/** Documentos de compra y venta del caso (para el registro de compras y ventas). */
export function documentosCaso(): Documento[] {
  const d = (x: Omit<Documento, 'total' | 'asientoId'>): Documento => ({ ...x, total: x.neto + x.exento + x.iva, asientoId: null });
  return [
    d({ id: 'doc-1', libro: 'compra', tipo: 'factura', folio: 1520, fecha: '2026-11-03', rut: '76.384.512-5', razonSocial: 'Viñedos y Aceites del Maule Ltda.', neto: 2_000_000, exento: 0, iva: 380_000, medio: 'credito', cuentaContrapartida: '1.1.04' }),
    d({ id: 'doc-2', libro: 'venta', tipo: 'factura', folio: 101, fecha: '2026-11-05', rut: '77.120.345-0', razonSocial: 'Restaurante El Mirador Ltda.', neto: 3_000_000, exento: 0, iva: 570_000, medio: 'credito', cuentaContrapartida: '4.1.01' }),
    d({ id: 'doc-3', libro: 'venta', tipo: 'boleta', folio: 1, fecha: '2026-11-08', rut: '66.666.666-6', razonSocial: 'Ventas del día con boletas', neto: 400_000, exento: 0, iva: 76_000, medio: 'caja', cuentaContrapartida: '4.1.01' }),
    d({ id: 'doc-4', libro: 'compra', tipo: 'factura_exenta', folio: 88, fecha: '2026-11-10', rut: '76.902.118-3', razonSocial: 'Inmobiliaria Los Andes SpA', neto: 0, exento: 450_000, iva: 0, medio: 'banco', cuentaContrapartida: '5.2.02' }),
    d({ id: 'doc-5', libro: 'compra', tipo: 'factura', folio: 77341, fecha: '2026-11-20', rut: '96.540.233-0', razonSocial: 'Eléctrica del Valle S.A.', neto: 120_000, exento: 0, iva: 22_800, medio: 'banco', cuentaContrapartida: '5.2.03' }),
  ];
}

/** El caso resuelto: los 10 asientos correctos, para ver el ejemplo completo. */
export function asientosSolucion(): Asiento[] {
  return MOVIMIENTOS_CASO.map((m) => ({
    id: `sol-${m.n}`,
    numero: m.n,
    fecha: m.fecha,
    glosa: m.glosa,
    movimientoCaso: m.n,
    origen: 'ejemplo',
    lineas: m.solucion.map((l) => ({ ...l })),
  }));
}
