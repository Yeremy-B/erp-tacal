import type { Cuenta } from './tipos';

// Plan de cuentas simplificado para la práctica.
// Supuesto pedagógico: nombres y códigos habituales en Chile, no un plan oficial del SII.
export const PLAN_DE_CUENTAS: Cuenta[] = [
  // Activo circulante
  { codigo: '1.1.01', nombre: 'Caja', tipo: 'activo', plazo: 'corto' },
  { codigo: '1.1.02', nombre: 'Banco', tipo: 'activo', plazo: 'corto' },
  { codigo: '1.1.03', nombre: 'Clientes', tipo: 'activo', plazo: 'corto' },
  { codigo: '1.1.04', nombre: 'Mercaderías', tipo: 'activo', plazo: 'corto' },
  { codigo: '1.1.05', nombre: 'IVA Crédito Fiscal', tipo: 'activo', plazo: 'corto' },
  { codigo: '1.1.06', nombre: 'PPM por recuperar', tipo: 'activo', plazo: 'corto' },
  // Activo fijo
  { codigo: '1.2.01', nombre: 'Muebles y útiles', tipo: 'activo', plazo: 'largo' },
  { codigo: '1.2.02', nombre: 'Equipos computacionales', tipo: 'activo', plazo: 'largo' },
  { codigo: '1.2.03', nombre: 'Vehículos', tipo: 'activo', plazo: 'largo' },
  { codigo: '1.2.09', nombre: 'Depreciación acumulada', tipo: 'activo', plazo: 'largo' },
  // Pasivo circulante
  { codigo: '2.1.01', nombre: 'Proveedores', tipo: 'pasivo', plazo: 'corto' },
  { codigo: '2.1.02', nombre: 'IVA Débito Fiscal', tipo: 'pasivo', plazo: 'corto' },
  { codigo: '2.1.03', nombre: 'Remuneraciones por pagar', tipo: 'pasivo', plazo: 'corto' },
  { codigo: '2.1.04', nombre: 'Retenciones por pagar', tipo: 'pasivo', plazo: 'corto' },
  { codigo: '2.1.05', nombre: 'Impuestos por pagar', tipo: 'pasivo', plazo: 'corto' },
  // Pasivo largo plazo
  { codigo: '2.2.01', nombre: 'Préstamo bancario largo plazo', tipo: 'pasivo', plazo: 'largo' },
  // Patrimonio
  { codigo: '3.1.01', nombre: 'Capital', tipo: 'patrimonio' },
  { codigo: '3.1.02', nombre: 'Resultados acumulados', tipo: 'patrimonio' },
  // Resultado ganancia
  { codigo: '4.1.01', nombre: 'Ventas', tipo: 'ganancia' },
  { codigo: '4.1.02', nombre: 'Otros ingresos', tipo: 'ganancia' },
  // Resultado pérdida
  { codigo: '5.1.01', nombre: 'Costo de ventas', tipo: 'perdida' },
  { codigo: '5.2.01', nombre: 'Remuneraciones', tipo: 'perdida' },
  { codigo: '5.2.02', nombre: 'Arriendos', tipo: 'perdida' },
  { codigo: '5.2.03', nombre: 'Gastos básicos', tipo: 'perdida' },
  { codigo: '5.2.04', nombre: 'Gastos bancarios', tipo: 'perdida' },
  { codigo: '5.2.05', nombre: 'Fletes', tipo: 'perdida' },
  { codigo: '5.2.06', nombre: 'Depreciación del ejercicio', tipo: 'perdida' },
  { codigo: '5.2.07', nombre: 'Gastos generales', tipo: 'perdida' },
];

/** Cuentas que el ERP usa por su cuenta (F29, tesorería, documentos). */
export const CUENTAS_CLAVE = {
  caja: '1.1.01',
  banco: '1.1.02',
  clientes: '1.1.03',
  mercaderias: '1.1.04',
  ivaCredito: '1.1.05',
  proveedores: '2.1.01',
  ivaDebito: '2.1.02',
  ventas: '4.1.01',
  costoVentas: '5.1.01',
} as const;

export const NOMBRE_TIPO: Record<Cuenta['tipo'], string> = {
  activo: 'Activo',
  pasivo: 'Pasivo',
  patrimonio: 'Patrimonio',
  ganancia: 'Resultado ganancia',
  perdida: 'Resultado pérdida',
};
