// Estado de la aplicación: se guarda en el navegador (localStorage), sin servidor.
import { useEffect, useReducer } from 'react';
import type { Asiento, Configuracion, Cuenta, Documento, Empresa, EstadoErp, LineaCartola } from './contabilidad/tipos';
import { PLAN_DE_CUENTAS } from './contabilidad/planCuentas';
import { EMPRESA_CASO, PERIODO_CASO, asientosSolucion, cartolaCaso, documentosCaso } from './contabilidad/caso';
import { asientoDeDocumento } from './contabilidad/documentos';
import { nuevoId, siguienteNumeroSeguro } from './utilidades';

export const CLAVE_GUARDADO = 'erp-tacal-v1';
export const VERSION = 1;

const CONFIG_INICIAL: Configuracion = { ppmTasa: 1, mostrarSoluciones: false, periodo: PERIODO_CASO, saldoInicialCartola: 0 };

/** Caso en blanco: el alumno registra los 10 movimientos. */
export function estadoCaso(alumno = ''): EstadoErp {
  return {
    version: VERSION,
    empresa: { ...EMPRESA_CASO, alumno },
    cuentas: PLAN_DE_CUENTAS.map((c) => ({ ...c })),
    asientos: [],
    documentos: [],
    cartola: cartolaCaso(),
    config: { ...CONFIG_INICIAL },
  };
}

/** Caso resuelto: los 10 asientos y los documentos, para ver un ejemplo completo. */
export function estadoEjemplo(alumno = ''): EstadoErp {
  return { ...estadoCaso(alumno), asientos: asientosSolucion(), documentos: documentosCaso() };
}

export type Accion =
  | { tipo: 'guardarAsiento'; asiento: Omit<Asiento, 'id' | 'numero'> & { id?: string } }
  | { tipo: 'eliminarAsiento'; id: string }
  | { tipo: 'guardarDocumento'; documento: Documento; generarAsiento: boolean }
  | { tipo: 'eliminarDocumento'; id: string }
  | { tipo: 'guardarCartola'; linea: LineaCartola }
  | { tipo: 'eliminarCartola'; id: string }
  | { tipo: 'guardarCuenta'; cuenta: Cuenta; codigoAnterior?: string }
  | { tipo: 'eliminarCuenta'; codigo: string }
  | { tipo: 'config'; cambios: Partial<Configuracion> }
  | { tipo: 'empresa'; cambios: Partial<Empresa> }
  | { tipo: 'reemplazar'; estado: EstadoErp };

export function reductor(e: EstadoErp, a: Accion): EstadoErp {
  switch (a.tipo) {
    case 'guardarAsiento': {
      const { id, ...datos } = a.asiento;
      if (id && e.asientos.some((x) => x.id === id))
        return { ...e, asientos: e.asientos.map((x) => (x.id === id ? { ...x, ...datos, id, numero: x.numero } : x)) };
      const nuevo: Asiento = { ...datos, id: id ?? nuevoId('as'), numero: siguienteNumeroSeguro(e.asientos) };
      return { ...e, asientos: [...e.asientos, nuevo] };
    }
    case 'eliminarAsiento':
      return {
        ...e,
        asientos: e.asientos.filter((x) => x.id !== a.id),
        documentos: e.documentos.map((d) => (d.asientoId === a.id ? { ...d, asientoId: null } : d)),
      };
    case 'guardarDocumento': {
      let doc = { ...a.documento };
      let asientos = e.asientos;
      if (a.generarAsiento && !doc.asientoId) {
        const asiento = asientoDeDocumento(doc, nuevoId('as'), siguienteNumeroSeguro(e.asientos));
        asientos = [...asientos, asiento];
        doc = { ...doc, asientoId: asiento.id };
      }
      const existe = e.documentos.some((d) => d.id === doc.id);
      return { ...e, asientos, documentos: existe ? e.documentos.map((d) => (d.id === doc.id ? doc : d)) : [...e.documentos, doc] };
    }
    case 'eliminarDocumento':
      return { ...e, documentos: e.documentos.filter((d) => d.id !== a.id) };
    case 'guardarCartola': {
      const existe = e.cartola.some((c) => c.id === a.linea.id);
      return { ...e, cartola: existe ? e.cartola.map((c) => (c.id === a.linea.id ? a.linea : c)) : [...e.cartola, a.linea] };
    }
    case 'eliminarCartola':
      return { ...e, cartola: e.cartola.filter((c) => c.id !== a.id) };
    case 'guardarCuenta': {
      const anterior = a.codigoAnterior ?? a.cuenta.codigo;
      const existe = e.cuentas.some((c) => c.codigo === anterior);
      const cuentas = existe ? e.cuentas.map((c) => (c.codigo === anterior ? a.cuenta : c)) : [...e.cuentas, a.cuenta];
      cuentas.sort((x, y) => x.codigo.localeCompare(y.codigo, 'es', { numeric: true }));
      return { ...e, cuentas };
    }
    case 'eliminarCuenta':
      return { ...e, cuentas: e.cuentas.filter((c) => c.codigo !== a.codigo) };
    case 'config':
      return { ...e, config: { ...e.config, ...a.cambios } };
    case 'empresa':
      return { ...e, empresa: { ...e.empresa, ...a.cambios } };
    case 'reemplazar':
      return a.estado;
  }
}

/** Revisa que un JSON (guardado o importado) tenga la forma esperada. Devuelve null si no sirve. */
export function leerEstado(datos: unknown): EstadoErp | null {
  if (!datos || typeof datos !== 'object') return null;
  const d = datos as Partial<EstadoErp>;
  if (d.version !== VERSION) return null;
  if (!d.empresa || !Array.isArray(d.cuentas) || !Array.isArray(d.asientos) || !Array.isArray(d.documentos) || !Array.isArray(d.cartola) || !d.config)
    return null;
  const entero = (n: unknown) => typeof n === 'number' && Number.isInteger(n);
  const asientosOk = d.asientos.every(
    (x) => typeof x?.id === 'string' && entero(x.numero) && typeof x.fecha === 'string' && Array.isArray(x.lineas) && x.lineas.every((l) => typeof l.cuenta === 'string' && entero(l.debe) && entero(l.haber)),
  );
  if (!asientosOk) return null;
  return { ...estadoCaso(), ...d, config: { ...CONFIG_INICIAL, ...d.config } } as EstadoErp;
}

function cargar(): EstadoErp {
  try {
    const texto = localStorage.getItem(CLAVE_GUARDADO);
    if (texto) {
      const e = leerEstado(JSON.parse(texto));
      if (e) return e;
    }
  } catch {
    // Sin acceso a localStorage o datos dañados: se parte con el caso en blanco.
  }
  return estadoCaso();
}

export function useErp() {
  const [estado, despachar] = useReducer(reductor, undefined, cargar);
  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(estado));
    } catch {
      // Navegador sin almacenamiento: la app funciona igual, pero no recuerda los cambios.
    }
  }, [estado]);
  return [estado, despachar] as const;
}
