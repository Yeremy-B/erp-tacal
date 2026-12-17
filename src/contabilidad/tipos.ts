// Tipos del ERP contable de práctica.
// Todos los montos son pesos chilenos enteros (sin decimales).

export type TipoCuenta = 'activo' | 'pasivo' | 'patrimonio' | 'ganancia' | 'perdida';

export interface Cuenta {
  codigo: string;
  nombre: string;
  tipo: TipoCuenta;
  /** Activo y pasivo circulante, o de largo plazo / fijo. Solo para indicadores. */
  plazo?: 'corto' | 'largo';
}

export interface LineaAsiento {
  cuenta: string;
  debe: number;
  haber: number;
  detalle?: string;
}

export type OrigenAsiento = 'manual' | 'documento' | 'tesoreria' | 'ejemplo';

export interface Asiento {
  id: string;
  numero: number;
  /** Fecha ISO AAAA-MM-DD */
  fecha: string;
  glosa: string;
  /** N° del movimiento del caso práctico que resuelve este asiento (opcional). */
  movimientoCaso?: number | null;
  origen: OrigenAsiento;
  lineas: LineaAsiento[];
}

export type LibroDocumento = 'venta' | 'compra';
export type TipoDocumento = 'factura' | 'factura_exenta' | 'boleta' | 'nota_credito';
export type MedioDocumento = 'credito' | 'caja' | 'banco';

export interface Documento {
  id: string;
  libro: LibroDocumento;
  tipo: TipoDocumento;
  folio: number;
  fecha: string;
  rut: string;
  razonSocial: string;
  neto: number;
  exento: number;
  iva: number;
  total: number;
  medio: MedioDocumento;
  /** Cuenta de gasto o activo para compras; cuenta de ingreso para ventas. */
  cuentaContrapartida: string;
  asientoId?: string | null;
}

export interface LineaCartola {
  id: string;
  fecha: string;
  descripcion: string;
  /** Cargo: sale plata del banco. */
  cargo: number;
  /** Abono: entra plata al banco. */
  abono: number;
}

export interface Empresa {
  razonSocial: string;
  rut: string;
  giro: string;
  alumno: string;
}

export interface Configuracion {
  /** Tasa de PPM en %, supuesto pedagógico editable. */
  ppmTasa: number;
  mostrarSoluciones: boolean;
  /** Período de trabajo AAAA-MM. */
  periodo: string;
  saldoInicialCartola: number;
}

export interface EstadoErp {
  version: number;
  empresa: Empresa;
  cuentas: Cuenta[];
  asientos: Asiento[];
  documentos: Documento[];
  cartola: LineaCartola[];
  config: Configuracion;
}
