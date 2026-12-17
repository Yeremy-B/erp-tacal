import { describe, expect, it } from 'vitest';
import { PLAN_DE_CUENTAS } from './planCuentas';
import { balanceOchoColumnas, calcularF29, estadoResultados, indicadores, libroMayor, validarAsiento } from './motor';
import { conciliar } from './conciliacion';
import { RESULTADOS_ESPERADOS, MOVIMIENTOS_CASO } from './caso';
import { estadoCaso, estadoEjemplo } from '../estado';
import { dvRut, normalizarRut, leerMonto, pesos } from './formato';
import { desglosarTotal, lineasDeDocumento } from './documentos';
import { documentosCaso } from './caso';

const L = (cuenta: string, debe: number, haber: number) => ({ cuenta, debe, haber });

describe('validación de partida doble', () => {
  it('acepta un asiento cuadrado', () => {
    expect(validarAsiento({ fecha: '2026-11-10', glosa: 'Pago', lineas: [L('5.2.02', 100, 0), L('1.1.02', 0, 100)] }, PLAN_DE_CUENTAS)).toEqual([]);
  });
  it('rechaza un asiento que no cuadra y explica la diferencia', () => {
    const e = validarAsiento({ fecha: '2026-11-10', glosa: 'Pago', lineas: [L('5.2.02', 100, 0), L('1.1.02', 0, 90)] }, PLAN_DE_CUENTAS);
    expect(e.join(' ')).toMatch(/No cuadra.*diferencia 10/);
  });
  it('rechaza líneas con Debe y Haber a la vez, sin monto, cuenta inexistente, decimales y fecha inválida', () => {
    const e = validarAsiento(
      { fecha: '2026-02-30', glosa: '', lineas: [L('5.2.02', 100, 100), L('9.9.99', 5, 0), L('1.1.01', 0, 0), L('1.1.02', 1.5, 0)] },
      PLAN_DE_CUENTAS,
    ).join(' | ');
    expect(e).toMatch(/fecha no es válida/);
    expect(e).toMatch(/glosa/);
    expect(e).toMatch(/no a los dos/);
    expect(e).toMatch(/9\.9\.99 no existe/);
    expect(e).toMatch(/falta el monto/);
    expect(e).toMatch(/enteros/);
  });
  it('pide al menos dos líneas', () => {
    expect(validarAsiento({ fecha: '2026-11-10', glosa: 'x', lineas: [L('1.1.01', 10, 0)] }, PLAN_DE_CUENTAS).join()).toMatch(/dos líneas/);
  });
});

describe('caso resuelto (ejemplo)', () => {
  const e = estadoEjemplo();
  it('cada asiento de la solución cuadra', () => {
    for (const m of MOVIMIENTOS_CASO) expect(validarAsiento({ fecha: m.fecha, glosa: m.glosa, lineas: m.solucion }, e.cuentas)).toEqual([]);
  });
  it('el balance de 8 columnas cuadra y da la utilidad esperada', () => {
    const b = balanceOchoColumnas(e.cuentas, e.asientos);
    expect(b.cuadra).toBe(true);
    expect(b.resultado).toBe(RESULTADOS_ESPERADOS.resultado);
    expect(b.totales.activo).toBe(17_614_000);
  });
  it('estado de resultados', () => {
    const r = estadoResultados(e.cuentas, e.asientos, '2026-01-01', '2026-12-31');
    expect(r.totalIngresos).toBe(RESULTADOS_ESPERADOS.ventas);
    expect(r.costoVentas).toBe(RESULTADOS_ESPERADOS.costoVentas);
    expect(r.margenBruto).toBe(1_360_000);
    expect(r.totalGastos).toBe(582_000);
    expect(r.resultado).toBe(778_000);
    expect(r.margenPorcentaje).toBe(40);
  });
  it('F29: débito, crédito y cuadratura con el registro de compras y ventas', () => {
    const f = calcularF29(e);
    expect(f.debitoContable).toBe(RESULTADOS_ESPERADOS.ivaDebito);
    expect(f.creditoContable).toBe(RESULTADOS_ESPERADOS.ivaCredito);
    expect(f.ivaAPagar).toBe(RESULTADOS_ESPERADOS.ivaAPagar);
    expect(f.remanente).toBe(0);
    expect(f.ppm).toBe(34_000);
    expect(f.totalAPagar).toBe(277_200);
    expect(f.cuadraConRegistro).toBe(true);
  });
  it('libro mayor de Banco con saldo acumulado', () => {
    const m = libroMayor(e.asientos, '1.1.02');
    expect(m.at(-1)?.saldo).toBe(RESULTADOS_ESPERADOS.banco);
    expect(m).toHaveLength(7);
  });
  it('conciliación: el cheque N° 2045 queda como cheque no cobrado y cuadra', () => {
    const c = conciliar(e.asientos, e.cartola, 0);
    expect(c.saldoCartola).toBe(RESULTADOS_ESPERADOS.saldoCartola);
    expect(c.chequesNoCobrados.map((m) => m.haber)).toEqual([1_190_000]);
    expect(c.depositosEnTransito).toEqual([]);
    expect(c.cuadra).toBe(true);
  });
  it('conciliación: detecta un cargo del banco que falta en libros', () => {
    const sinComision = e.asientos.filter((a) => a.movimientoCaso !== 10);
    const c = conciliar(sinComision, e.cartola, 0);
    expect(c.cargosNoContabilizados.map((l) => l.cargo)).toEqual([12_000]);
    expect(c.cuadra).toBe(true);
    expect(c.saldoAjustadoLibro).toBe(RESULTADOS_ESPERADOS.banco);
  });
  it('indicadores gerenciales', () => {
    const i = indicadores(e);
    expect(i.disponible).toBe(RESULTADOS_ESPERADOS.banco + RESULTADOS_ESPERADOS.caja);
    expect(i.porPagar).toBe(1_190_000);
    expect(i.porCobrar).toBe(0);
    expect(i.patrimonio).toBe(15_778_000);
    expect(i.liquidez).toBeCloseTo(16_114_000 / 1_836_000, 1);
  });
});

describe('caso en blanco', () => {
  it('no hay asientos y los reportes muestran ceros sin romperse', () => {
    const e = estadoCaso();
    expect(e.asientos).toEqual([]);
    expect(balanceOchoColumnas(e.cuentas, e.asientos).filas).toEqual([]);
    expect(calcularF29(e).hayMovimientos).toBe(false);
    expect(indicadores(e).liquidez).toBeNull();
  });
});

describe('formatos chilenos', () => {
  it('RUT y dígito verificador', () => {
    expect(dvRut('76384512')).toBe('5');
    expect(normalizarRut('76384512-5')).toBe('76.384.512-5');
    expect(normalizarRut('76.384.512-4')).toBeNull();
    expect(normalizarRut('96.771.450-k')).toBe('96.771.450-K');
  });
  it('montos', () => {
    expect(pesos(1234567)).toBe('$1.234.567');
    expect(pesos(-500)).toBe('-$500');
    expect(leerMonto('$ 1.234')).toBe(1234);
    expect(leerMonto('12,5')).toBeNull();
  });
});

describe('documentos', () => {
  it('desglosa una boleta con IVA incluido', () => {
    expect(desglosarTotal(476_000)).toEqual({ neto: 400_000, iva: 76_000 });
  });
  it('el asiento de cada documento del caso cuadra', () => {
    for (const d of documentosCaso()) {
      const lineas = lineasDeDocumento(d);
      expect(validarAsiento({ fecha: d.fecha, glosa: 'x', lineas }, PLAN_DE_CUENTAS)).toEqual([]);
    }
  });
  it('una nota de crédito de venta invierte el asiento', () => {
    const nc = { ...documentosCaso()[1], tipo: 'nota_credito' as const, neto: 100, iva: 19, total: 119 };
    expect(lineasDeDocumento(nc)).toEqual([L('1.1.03', 0, 119), L('4.1.01', 100, 0), L('2.1.02', 19, 0)]);
  });
});
