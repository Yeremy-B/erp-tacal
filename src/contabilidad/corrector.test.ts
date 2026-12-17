import { describe, expect, it } from 'vitest';
import { revisarCaso } from './corrector';
import { estadoCaso, estadoEjemplo, reductor } from '../estado';
import { MOVIMIENTOS_CASO } from './caso';

describe('corrector del caso', () => {
  it('el caso resuelto obtiene 10 de 10 y todos los chequeos', () => {
    const r = revisarCaso(estadoEjemplo());
    expect(r.correctos).toBe(10);
    expect(r.chequeos.every((c) => c.ok)).toBe(true);
  });

  it('el caso en blanco queda todo pendiente', () => {
    const r = revisarCaso(estadoCaso());
    expect(r.correctos).toBe(0);
    expect(r.movimientos.every((m) => m.estado === 'pendiente')).toBe(true);
    expect(r.chequeos.find((c) => c.id === 'balance')?.obtenido).toBe('N/D');
  });

  it('acepta líneas en otro orden y el movimiento dividido en dos asientos', () => {
    let e = estadoCaso();
    const m3 = MOVIMIENTOS_CASO[2];
    e = reductor(e, { tipo: 'guardarAsiento', asiento: { fecha: m3.fecha, glosa: 'Venta', movimientoCaso: 3, origen: 'manual', lineas: [m3.solucion[2], m3.solucion[3], m3.solucion[0]] } });
    e = reductor(e, { tipo: 'guardarAsiento', asiento: { fecha: m3.fecha, glosa: 'Costo', movimientoCaso: 3, origen: 'manual', lineas: [m3.solucion[4], m3.solucion[1]] } });
    const r = revisarCaso(e).movimientos[2];
    expect(r.estado).toBe('correcto');
    expect(r.asientos).toEqual([1, 2]);
  });

  it('reconoce un asiento correcto sin N° de movimiento', () => {
    const m5 = MOVIMIENTOS_CASO[4];
    const e = reductor(estadoCaso(), { tipo: 'guardarAsiento', asiento: { fecha: m5.fecha, glosa: 'Arriendo', origen: 'manual', lineas: m5.solucion } });
    const r = revisarCaso(e).movimientos[4];
    expect(r.estado).toBe('correcto');
    expect(r.reconocidoSolo).toBe(true);
  });

  it('explica qué está mal: cuenta faltante, lado equivocado, monto y cuenta que sobra', () => {
    const e = reductor(estadoCaso(), {
      tipo: 'guardarAsiento',
      asiento: {
        fecha: '2026-11-04',
        glosa: 'Compra',
        movimientoCaso: 2,
        origen: 'manual',
        // Mercaderías por el total, IVA omitido; Proveedores bien; Caja sobra.
        lineas: [
          { cuenta: '1.1.04', debe: 2_380_000, haber: 0 },
          { cuenta: '2.1.01', debe: 0, haber: 2_380_000 },
          { cuenta: '1.1.01', debe: 1, haber: 0 },
          { cuenta: '1.1.01', debe: 0, haber: 2 },
          { cuenta: '5.2.07', debe: 1, haber: 0 },
        ],
      },
    });
    const r = revisarCaso(e).movimientos[1];
    expect(r.estado).toBe('incorrecto');
    const t = r.observaciones.join(' | ');
    expect(t).toMatch(/Falta la cuenta 1\.1\.05 IVA Crédito Fiscal, que va al Debe/);
    expect(t).toMatch(/1\.1\.04 Mercaderías está en el lado correcto, pero el monto/);
    expect(t).toMatch(/1\.1\.01 Caja no va en este movimiento/);
    expect(t).toMatch(/fecha del enunciado es 03-11-2026/);
  });

  it('avisa el lado equivocado', () => {
    const m9 = MOVIMIENTOS_CASO[8];
    const e = reductor(estadoCaso(), {
      tipo: 'guardarAsiento',
      asiento: { fecha: m9.fecha, glosa: 'Depósito', movimientoCaso: 9, origen: 'manual', lineas: [{ cuenta: '1.1.01', debe: 400_000, haber: 0 }, { cuenta: '1.1.02', debe: 0, haber: 400_000 }] },
    });
    expect(revisarCaso(e).movimientos[8].observaciones.join(' ')).toMatch(/1\.1\.02 Banco va al Debe, no al Haber/);
  });
});
